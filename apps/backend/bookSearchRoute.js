import express from "express";
import { recordExternalApiCall } from "./apiMetricsStore.js";

export const bookSearchRoute = express.Router();

const KAKAO_TIMEOUT_MS = 5_000;
const MAX_QUERY_LENGTH = 100;
const SEARCH_CACHE_TTL_MS = 15 * 60 * 1000; // 15분
const MAX_SEARCH_CACHE_ENTRIES = 500;

/** @type {Map<string, { expiresAt: number, value: { items: unknown[], total: number } }>} */
const searchCache = new Map();

export function getSearchCacheStats() {
  return {
    size: searchCache.size,
    maxSize: MAX_SEARCH_CACHE_ENTRIES,
  };
}

export function clearSearchCache() {
  const cleared = searchCache.size;
  searchCache.clear();
  return cleared;
}

function getSearchCache(key) {
  const entry = searchCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    searchCache.delete(key);
    return undefined;
  }
  // LRU 갱신: 최근 조회된 항목을 Map 끝으로 이동
  searchCache.delete(key);
  searchCache.set(key, entry);
  return entry.value;
}

function setSearchCache(key, value) {
  if (searchCache.has(key)) {
    searchCache.delete(key);
  } else if (searchCache.size >= MAX_SEARCH_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey !== undefined) {
      searchCache.delete(oldestKey);
    }
  }
  searchCache.set(key, {
    expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
    value,
  });
}

/**
 * 카카오 책 소개(contents)의 HTML 태그/엔티티를 안전하게 정리한다.
 * 엔티티는 태그 제거 후에 디코딩하고, 복원된 태그가 있으면 한 번 더 제거한다.
 */
export function cleanBookDescription(raw) {
  return String(raw || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div)>/gi, "\n")
    .replace(
      /<\/?(?:br|p|div|span|b|strong|i|em|u|s|sub|sup|ul|ol|li|h[1-6]|a|hr|font|blockquote|pre|code|img|table|tr|td|th|thead|tbody|section|article)\b[^>]*>/gi,
      "",
    )
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (m, code) => safeFromCodePoint(Number(code), m))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, code) =>
      safeFromCodePoint(parseInt(code, 16), m),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<\/?(?:br|p|div|span|b|strong|i|em|u|s|sub|sup|ul|ol|li|h[1-6]|a|hr|font|blockquote|pre|code|img|table|tr|td|th|thead|tbody|section|article)\b[^>]*>/gi,
      "",
    )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function safeFromCodePoint(code, fallback) {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return fallback;
  try {
    return String.fromCodePoint(code);
  } catch {
    return fallback;
  }
}

bookSearchRoute.get("/books", async (req, res) => {
  const rawQuery = req.query.query;
  if (typeof rawQuery !== "string") {
    return res.status(400).json({
      code: "invalid_query",
      error: "Query parameter is required",
    });
  }

  const query = rawQuery.trim();
  if (!query || query.length > MAX_QUERY_LENGTH) {
    return res.status(400).json({
      code: "invalid_query",
      error: `Query must be between 1 and ${MAX_QUERY_LENGTH} characters`,
    });
  }

  const cacheKey = query.toLowerCase();
  const cached = getSearchCache(cacheKey);
  if (cached) {
    recordExternalApiCall({
      provider: "kakao",
      endpoint: "book_search",
      cached: true,
    });
    res.setHeader("X-Search-Cache", "HIT");
    return res.json(cached);
  }

  const kakaoApiKey = process.env.KAKAO_REST_API_KEY;
  if (!kakaoApiKey) {
    console.error("[bookSearchRoute] KAKAO_REST_API_KEY is not configured");
    return res.status(500).json({
      code: "server_config_error",
      error: "Book search service is not configured",
    });
  }

  const url = `https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(
    query,
  )}&size=30&sort=accuracy`;

  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `KakaoAK ${kakaoApiKey}`,
      },
      signal: AbortSignal.timeout(KAKAO_TIMEOUT_MS),
    });

    recordExternalApiCall({
      provider: "kakao",
      endpoint: "book_search",
      ok: response.ok,
      status: response.status,
      latencyMs: Date.now() - startedAt,
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      console.error(
        `[bookSearchRoute] Kakao API error (${response.status}):`,
        data ?? "non-json response",
      );
      return res.status(502).json({
        code: "upstream_error",
        error: "Failed to fetch book search results",
      });
    }

    const mappedItems = (data?.documents || []).map((doc) => ({
      title: doc.title,
      author: (doc.authors || []).join(", "),
      image: doc.thumbnail || "",
      description: cleanBookDescription(doc.contents),
      publisher: doc.publisher || "",
      isbn: doc.isbn || "",
    }));

    const payload = {
      items: mappedItems,
      total: data?.meta?.total_count || 0,
    };

    setSearchCache(cacheKey, payload);
    res.setHeader("X-Search-Cache", "MISS");
    return res.json(payload);
  } catch (err) {
    if (err?.name === "TimeoutError") {
      console.error("[bookSearchRoute] Kakao API timeout");
      return res.status(504).json({
        code: "upstream_timeout",
        error: "Book search request timed out",
      });
    }
    console.error("[bookSearchRoute] Failed to fetch Kakao books:", err);
    return res.status(502).json({
      code: "upstream_error",
      error: "Failed to fetch book search results",
    });
  }
});
