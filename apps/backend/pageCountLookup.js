import { recordExternalApiCall } from "./apiMetricsStore.js";

const EXTERNAL_TIMEOUT_MS = 3_500;
const MIN_PAGE_COUNT = 10;
const MAX_PAGE_COUNT = 10_000;
const POSITIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24시간
const NEGATIVE_CACHE_TTL_MS = 60 * 60 * 1000; // 1시간
const MAX_CACHE_ENTRIES = 500;

/** @type {Map<string, { expiresAt: number, value: { pageCount: number, source: string, isbn13: string } | null }>} */
const pageCountCache = new Map();

export function getPageCountCacheStats() {
  return {
    size: pageCountCache.size,
    maxSize: MAX_CACHE_ENTRIES,
  };
}

export function clearPageCountCache() {
  const cleared = pageCountCache.size;
  pageCountCache.clear();
  return cleared;
}

function getCachedEntry(isbn13) {
  const entry = pageCountCache.get(isbn13);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    pageCountCache.delete(isbn13);
    return undefined;
  }
  return entry.value;
}

function setCachedEntry(isbn13, value, ttlMs) {
  if (pageCountCache.size >= MAX_CACHE_ENTRIES && !pageCountCache.has(isbn13)) {
    const oldestKey = pageCountCache.keys().next().value;
    if (oldestKey !== undefined) {
      pageCountCache.delete(oldestKey);
    }
  }
  pageCountCache.set(isbn13, {
    expiresAt: Date.now() + ttlMs,
    value,
  });
}

function isValidPageCount(num) {
  return (
    Number.isInteger(num) && num >= MIN_PAGE_COUNT && num <= MAX_PAGE_COUNT
  );
}

/**
 * 10자리 ISBN을 13자리 ISBN-13(978 접두)으로 변환합니다.
 * 유효한 ISBN-10 형식이 아니면 빈 문자열을 반환합니다.
 *
 * @param {string} rawIsbn10
 * @returns {string}
 */
export function isbn10To13(rawIsbn10) {
  const clean = String(rawIsbn10 ?? "")
    .replace(/[^0-9Xx]/g, "")
    .toUpperCase();
  if (!/^\d{9}[\dX]$/.test(clean)) {
    return "";
  }

  let checkSum10 = 0;
  for (let i = 0; i < 10; i += 1) {
    const ch = clean[i];
    const digit = i === 9 && ch === "X" ? 10 : Number(ch);
    checkSum10 += digit * (10 - i);
  }
  if (checkSum10 % 11 !== 0) {
    return "";
  }

  const core = `978${clean.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(core[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${core}${checkDigit}`;
}

/**
 * 기본 ISBN 및 보조 ISBN 목록에서 중복 없는 13자리 ISBN-13 후보 목록을 추출합니다.
 *
 * @param {string | null | undefined} primaryIsbn
 * @param {ReadonlyArray<string>} [altIsbns]
 * @returns {string[]}
 */
export function extractIsbnCandidates(primaryIsbn, altIsbns = []) {
  const inputs = [];
  if (typeof primaryIsbn === "string" && primaryIsbn.trim()) {
    inputs.push(primaryIsbn);
  }
  if (Array.isArray(altIsbns)) {
    for (const alt of altIsbns) {
      if (typeof alt === "string" && alt.trim()) {
        inputs.push(alt);
      }
    }
  }

  const seen = new Set();
  const result = [];

  for (const raw of inputs) {
    const tokens = raw.split(/[\s,;]+/).filter(Boolean);
    for (const token of tokens) {
      const clean = token.replace(/[^0-9Xx]/g, "").toUpperCase();
      let isbn13 = "";
      if (/^\d{13}$/.test(clean)) {
        isbn13 = clean;
      } else if (/^\d{9}[\dX]$/.test(clean)) {
        isbn13 = isbn10To13(clean);
      }
      if (isbn13 && !seen.has(isbn13)) {
        seen.add(isbn13);
        result.push(isbn13);
      }
    }
  }

  return result;
}

export function isKoreanIsbn13(isbn13) {
  return (
    typeof isbn13 === "string" &&
    (isbn13.startsWith("97889") || isbn13.startsWith("97911"))
  );
}

/**
 * 도서 쪽수 숫자 또는 비정형 문자열(예: "xiv, 344 p.", "1책(280p)", "350쪽")에서
 * 유효한 총 페이지 수(10 ~ 10,000)를 파싱합니다.
 *
 * @param {unknown} raw
 * @returns {number | null}
 */
export function parsePageCountString(raw) {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return null;
    const rounded = Math.trunc(raw);
    return isValidPageCount(rounded) ? rounded : null;
  }

  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1) 명시적 쪽수 단위(p., pages, 쪽, 면)가 붙은 숫자 우선 추출
  const unitRegex = /(\d{1,5})\s*(?:p\.?|pages?|쪽|면)(?![a-zA-Z가-힣])/gi;
  const unitValues = [];
  let match;
  while ((match = unitRegex.exec(trimmed)) !== null) {
    const val = Number(match[1]);
    if (isValidPageCount(val)) {
      unitValues.push(val);
    }
  }
  if (unitValues.length > 0) {
    return Math.max(...unitValues);
  }

  // 2) 판형/권수/연도 등 단위가 결합된 비쪽수 토큰 제거 후 순수 숫자 추출
  const withoutDimensionTokens = trimmed.replace(
    /\d+(?:\.\d+)?\s*(?:cm|mm|권|책|년|판|쇄|호|부|장|원|g|kg)(?![a-zA-Z가-힣])/gi,
    " ",
  );

  const numberTokens = withoutDimensionTokens.match(/\d{1,5}/g) ?? [];
  const validNumbers = numberTokens
    .map((token) => Number(token))
    .filter((num) => isValidPageCount(num));

  if (validNumbers.length > 0) {
    return Math.max(...validNumbers);
  }

  return null;
}

/**
 * 국립중앙도서관 ISBN 서지정보 Open API에서 쪽수를 조회합니다.
 * NL_SEOJI_API_KEY가 없으면 호출을 건너뜁니다.
 */
async function fetchFromNlSeoji(isbn13) {
  const certKey = process.env.NL_SEOJI_API_KEY?.trim();
  if (!certKey) return null;

  const url = new URL("https://www.nl.go.kr/seoji/SearchApi.do");
  url.searchParams.set("cert_key", certKey);
  url.searchParams.set("result_style", "json");
  url.searchParams.set("page_no", "1");
  url.searchParams.set("page_size", "5");
  url.searchParams.set("isbn", isbn13);

  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      recordExternalApiCall({
        provider: "nl_seoji",
        endpoint: "SearchApi",
        ok: false,
        status: response.status,
        latencyMs,
      });
      return null;
    }

    const data = await response.json();
    recordExternalApiCall({
      provider: "nl_seoji",
      endpoint: "SearchApi",
      ok: true,
      status: response.status,
      latencyMs,
    });

    const docs = Array.isArray(data?.docs) ? data.docs : [];
    for (const doc of docs) {
      const parsed = parsePageCountString(doc?.PAGE);
      if (parsed !== null) {
        return parsed;
      }
    }
    return null;
  } catch {
    recordExternalApiCall({
      provider: "nl_seoji",
      endpoint: "SearchApi",
      ok: false,
      status: null,
      latencyMs: Date.now() - startedAt,
    });
    return null;
  }
}

/**
 * Google Books API에서 ISBN 정밀 검색으로 쪽수를 조회합니다.
 */
async function fetchFromGoogleBooks(isbn13) {
  const url = new URL("https://www.googleapis.com/books/v1/volumes");
  url.searchParams.set("q", `isbn:${isbn13}`);
  url.searchParams.set("maxResults", "5");

  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();
  if (apiKey) {
    url.searchParams.set("key", apiKey);
  }

  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      recordExternalApiCall({
        provider: "google_books",
        endpoint: "volumes_isbn",
        ok: false,
        status: response.status,
        latencyMs,
      });
      return null;
    }

    const data = await response.json();
    recordExternalApiCall({
      provider: "google_books",
      endpoint: "volumes_isbn",
      ok: true,
      status: response.status,
      latencyMs,
    });

    const items = Array.isArray(data?.items) ? data.items : [];
    const exactMatchItems = [];
    const otherItems = [];

    for (const item of items) {
      const identifiers = Array.isArray(item?.volumeInfo?.industryIdentifiers)
        ? item.volumeInfo.industryIdentifiers
        : [];
      const matchesIsbn = identifiers.some(
        (idObj) =>
          String(idObj?.identifier ?? "").replace(/[^0-9Xx]/g, "") === isbn13,
      );
      if (matchesIsbn) {
        exactMatchItems.push(item);
      } else {
        otherItems.push(item);
      }
    }

    for (const item of [...exactMatchItems, ...otherItems]) {
      const parsed = parsePageCountString(item?.volumeInfo?.pageCount);
      if (parsed !== null) {
        return parsed;
      }
    }
    return null;
  } catch {
    recordExternalApiCall({
      provider: "google_books",
      endpoint: "volumes_isbn",
      ok: false,
      status: null,
      latencyMs: Date.now() - startedAt,
    });
    return null;
  }
}

/**
 * Open Library Books API에서 ISBN 기반으로 쪽수를 조회합니다.
 */
async function fetchFromOpenLibrary(isbn13) {
  const url = `https://openlibrary.org/isbn/${encodeURIComponent(isbn13)}.json`;
  const startedAt = Date.now();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    });
    const latencyMs = Date.now() - startedAt;

    if (response.status === 404) {
      recordExternalApiCall({
        provider: "open_library",
        endpoint: "isbn",
        ok: true,
        status: 404,
        latencyMs,
      });
      return null;
    }

    if (!response.ok) {
      recordExternalApiCall({
        provider: "open_library",
        endpoint: "isbn",
        ok: false,
        status: response.status,
        latencyMs,
      });
      return null;
    }

    const data = await response.json();
    recordExternalApiCall({
      provider: "open_library",
      endpoint: "isbn",
      ok: true,
      status: response.status,
      latencyMs,
    });

    return (
      parsePageCountString(data?.number_of_pages) ??
      parsePageCountString(data?.pagination)
    );
  } catch {
    recordExternalApiCall({
      provider: "open_library",
      endpoint: "isbn",
      ok: false,
      status: null,
      latencyMs: Date.now() - startedAt,
    });
    return null;
  }
}

const SOURCE_FETCHERS = {
  nl_seoji: fetchFromNlSeoji,
  google_books: fetchFromGoogleBooks,
  open_library: fetchFromOpenLibrary,
};

/**
 * ISBN(들)을 기준으로 국내·해외 도서 API를 Waterfall 방식으로 조회하여 총 페이지 수를 찾습니다.
 *
 * @param {string | null | undefined} primaryIsbn
 * @param {{ altIsbns?: ReadonlyArray<string>, skipCache?: boolean }} [options]
 * @returns {Promise<{ pageCount: number, source: string, isbn13: string } | null>}
 */
export async function lookupPageCountByIsbn(primaryIsbn, options = {}) {
  const { altIsbns = [], skipCache = false } = options;
  const candidates = extractIsbnCandidates(primaryIsbn, altIsbns);
  if (candidates.length === 0) {
    return null;
  }

  for (const isbn13 of candidates) {
    if (!skipCache) {
      const cached = getCachedEntry(isbn13);
      if (cached !== undefined) {
        recordExternalApiCall({
          provider: cached?.source ?? "google_books",
          endpoint: "page_count_cache",
          cached: true,
        });
        if (cached !== null) {
          return cached;
        }
        continue;
      }
    }

    const sourceOrder = isKoreanIsbn13(isbn13)
      ? ["nl_seoji", "google_books", "open_library"]
      : ["google_books", "open_library", "nl_seoji"];

    let resolved = null;
    for (const source of sourceOrder) {
      const fetcher = SOURCE_FETCHERS[source];
      const pageCount = await fetcher(isbn13);
      if (pageCount !== null) {
        resolved = { pageCount, source, isbn13 };
        break;
      }
    }

    if (resolved) {
      setCachedEntry(isbn13, resolved, POSITIVE_CACHE_TTL_MS);
      return resolved;
    }

    setCachedEntry(isbn13, null, NEGATIVE_CACHE_TTL_MS);
  }

  return null;
}
