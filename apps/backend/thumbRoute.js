import express from "express";
import crypto from "crypto";
import { recordExternalApiCall } from "./apiMetricsStore.js";
import { getSupabaseAdmin } from "./supabaseAdmin.js";

export const thumbRoute = express.Router();

const THUMB_BUCKET = process.env.THUMB_BUCKET || "thumbnails";
const UPSTREAM_TIMEOUT_MS = 8_000;
const HIRES_LOOKUP_TIMEOUT_MS = 5_000;
const HIRES_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12h
const HIRES_MISS_CACHE_TTL_MS = 15 * 60 * 1000; // 15m
const MAX_HIRES_CACHE_ENTRIES = 2000;
const MAX_REDIRECT_HOPS = 3;
const MAX_THUMB_BYTES = 5 * 1024 * 1024; // 5MB

const ALLOW_HOSTS = [
  "books.google.com",
  "books.googleusercontent.com",
  "lh3.googleusercontent.com",
  "shopping-phinf.pstatic.net",
  "bookthumb-phinf.pstatic.net",
  "ssl.pstatic.net",
  "kakaocdn.net",
  "daumcdn.net",
];

function isOwnStoragePublicUrl(src) {
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  if (!supabaseUrl) return false;
  try {
    const target = new URL(src);
    const own = new URL(supabaseUrl);
    return (
      target.origin === own.origin &&
      target.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

/** @type {Map<string, Promise<string>>} */
const inFlightThumbs = new Map();
/** @type {Set<string>} */
const syncedThumbUrls = new Set();
const MAX_SYNCED_THUMB_CACHE = 2000;
/** @type {Map<string, { image: string | null; expiresAt: number }>} */
const hiresThumbCache = new Map();

export function clearHiresThumbCache() {
  hiresThumbCache.clear();
}

function normalizeIsbn(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.replace(/[^0-9Xx]/g, "").toUpperCase();
  if (cleaned.length === 13 && /^\d{13}$/.test(cleaned)) return cleaned;
  if (cleaned.length === 10 && /^\d{9}[\dX]$/.test(cleaned)) return cleaned;
  return "";
}

function upgradeKakaoThumbUrl(src) {
  if (!src || typeof src !== "string") return null;
  const normalized = src.trim().startsWith("http://")
    ? `https://${src.trim().slice("http://".length)}`
    : src.trim();
  try {
    const parsed = new URL(normalized);
    if (
      parsed.hostname.toLowerCase().endsWith("kakaocdn.net") &&
      /\/thumb\/R\d+x\d+(?:\.q\d+)?(?=\/|$)/i.test(parsed.pathname)
    ) {
      parsed.pathname = parsed.pathname.replace(
        /\/thumb\/R\d+x\d+(?:\.q\d+)?(?=\/|$)/i,
        "/thumb/R480x720.q90",
      );
      return parsed.toString();
    }
    return normalized;
  } catch {
    return null;
  }
}

function syncBookThumbnailToStorage(originalSrc, publicUrl) {
  if (!originalSrc || !publicUrl || originalSrc === publicUrl) return;
  if (syncedThumbUrls.has(originalSrc)) return;

  if (syncedThumbUrls.size >= MAX_SYNCED_THUMB_CACHE) {
    syncedThumbUrls.clear();
  }
  syncedThumbUrls.add(originalSrc);

  const supabaseAdmin = getSupabaseAdmin();
  void supabaseAdmin
    .from("books")
    .update({ thumbnail: publicUrl })
    .eq("thumbnail", originalSrc)
    .then(({ error }) => {
      if (error) {
        syncedThumbUrls.delete(originalSrc);
        console.warn(
          "[thumbRoute] book thumbnail sync warning:",
          error.message,
        );
      }
    })
    .catch((err) => {
      syncedThumbUrls.delete(originalSrc);
      console.warn("[thumbRoute] book thumbnail sync failed:", err);
    });
}

function assertAllowedSrc(src) {
  let url;
  try {
    url = new URL(src);
  } catch {
    throw new Error("invalid_src");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("invalid_protocol");
  }

  if (url.port !== "") {
    throw new Error("port_not_allowed");
  }

  const host = url.hostname.toLowerCase();
  const allowed = ALLOW_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  if (!allowed) {
    throw new Error("src_not_allowed");
  }

  return url.toString();
}

function makeThumbPath(src) {
  const hash = crypto
    .createHash("sha256")
    .update(src)
    .digest("hex")
    .slice(0, 32);

  return `thumb/${hash}`;
}

async function fetchWithValidatedRedirects(initialUrl) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
    const startedAt = Date.now();
    const response = await fetch(currentUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      headers: {
        accept:
          "image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.5",
        "user-agent": "BookLogThumbProxy/1.0",
      },
    });
    recordExternalApiCall({
      provider: "thumb_cdn",
      endpoint: "thumb_fetch",
      ok: response.status < 400,
      status: response.status,
      latencyMs: Date.now() - startedAt,
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECT_HOPS) {
        throw Object.assign(new Error("too_many_redirects"), { status: 502 });
      }
      const nextUrl = new URL(location, currentUrl).toString();
      currentUrl = assertAllowedSrc(nextUrl);
      continue;
    }

    return response;
  }

  throw Object.assign(new Error("too_many_redirects"), { status: 502 });
}

async function readBoundedBuffer(response, maxBytes) {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw Object.assign(new Error("upstream_too_large"), { status: 502 });
    }
  }

  if (!response.body) {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > maxBytes) {
      throw Object.assign(new Error("upstream_too_large"), { status: 502 });
    }
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw Object.assign(new Error("upstream_too_large"), { status: 502 });
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}

async function resolveOrCacheThumb(allowedSrc, storagePath) {
  const supabaseAdmin = getSupabaseAdmin();
  const bucket = supabaseAdmin.storage.from(THUMB_BUCKET);

  try {
    const { data: exists, error: existsError } =
      await bucket.exists(storagePath);
    if (!existsError && exists) {
      return bucket.getPublicUrl(storagePath).data.publicUrl;
    }
    if (existsError) {
      console.warn(
        "[thumbRoute] storage exists check warning:",
        existsError.message,
      );
    }
  } catch (err) {
    console.warn("[thumbRoute] storage exists check failed:", err);
  }

  let upstream = null;
  const upgradedSrc = upgradeKakaoThumbUrl(allowedSrc);
  if (upgradedSrc && upgradedSrc !== allowedSrc) {
    try {
      const validatedUpgraded = assertAllowedSrc(upgradedSrc);
      const candidate = await fetchWithValidatedRedirects(validatedUpgraded);
      const candidateContentType = candidate.headers.get("content-type") || "";
      const candidateMime = candidateContentType
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (candidate.ok && ALLOWED_IMAGE_MIME_TYPES.has(candidateMime)) {
        upstream = candidate;
      }
    } catch {
      // 업그레이드 URL 실패 시 원본 allowedSrc로 조용히 폴백
    }
  }

  if (!upstream) {
    upstream = await fetchWithValidatedRedirects(allowedSrc);
  }

  if (!upstream.ok) {
    throw Object.assign(new Error(`upstream_${upstream.status}`), {
      status: 502,
    });
  }

  const rawContentType = upstream.headers.get("content-type") || "";
  const mimeType = rawContentType.split(";")[0].trim().toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
    throw Object.assign(new Error("upstream_not_image"), { status: 502 });
  }

  const buffer = await readBoundedBuffer(upstream, MAX_THUMB_BYTES);
  const { error: uploadError } = await bucket.upload(storagePath, buffer, {
    upsert: true,
    contentType: mimeType,
    cacheControl: "31536000",
  });

  if (uploadError) {
    console.error("[thumbRoute] storage upload failed:", uploadError);
    throw Object.assign(new Error("storage_upload_failed"), { status: 500 });
  }

  return bucket.getPublicUrl(storagePath).data.publicUrl;
}

thumbRoute.get("/thumb", async (req, res) => {
  const src = req.query.src;

  if (!src || typeof src !== "string") {
    return res
      .status(400)
      .json({ code: "invalid_src", error: "src query is required" });
  }

  // 이미 자체 Supabase Storage 공개 URL인 경우 즉시 리다이렉트(구버전 프론트 하위 호환)
  if (isOwnStoragePublicUrl(src)) {
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.redirect(302, src);
  }

  let allowedSrc;
  try {
    allowedSrc = assertAllowedSrc(src);
  } catch {
    return res
      .status(400)
      .json({ code: "invalid_src", error: "Invalid thumbnail source" });
  }

  const storagePath = makeThumbPath(allowedSrc);

  let pending = inFlightThumbs.get(storagePath);
  if (!pending) {
    pending = resolveOrCacheThumb(allowedSrc, storagePath).finally(() => {
      inFlightThumbs.delete(storagePath);
    });
    inFlightThumbs.set(storagePath, pending);
  }

  try {
    const publicUrl = await pending;
    syncBookThumbnailToStorage(allowedSrc, publicUrl);
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.redirect(302, publicUrl);
  } catch (err) {
    if (err?.name === "TimeoutError") {
      return res.status(504).json({
        code: "upstream_timeout",
        error: "Thumbnail request timed out",
      });
    }
    const status = typeof err?.status === "number" ? err.status : 502;
    const message =
      status === 500 ? "Thumbnail storage failed" : "Failed to load thumbnail";
    return res
      .status(status)
      .json({ code: err?.message || "thumb_error", error: message });
  }
});

thumbRoute.get("/thumb/hires", async (req, res) => {
  const isbn = normalizeIsbn(req.query.isbn);
  if (!isbn) {
    return res.status(400).json({
      code: "invalid_isbn",
      error: "Valid ISBN-10 or ISBN-13 is required",
    });
  }

  const now = Date.now();
  const cached = hiresThumbCache.get(isbn);
  if (cached && cached.expiresAt > now) {
    recordExternalApiCall({
      provider: "kakao",
      endpoint: "thumb_hires",
      cached: true,
    });
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.json({ image: cached.image });
  }

  const kakaoApiKey = process.env.KAKAO_REST_API_KEY?.trim();
  if (!kakaoApiKey) {
    res.setHeader("Cache-Control", "public, max-age=300");
    return res.json({ image: null });
  }

  const url = `https://dapi.kakao.com/v3/search/book?target=isbn&query=${encodeURIComponent(
    isbn,
  )}&size=3`;
  const startedAt = Date.now();

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `KakaoAK ${kakaoApiKey}`,
      },
      signal: AbortSignal.timeout(HIRES_LOOKUP_TIMEOUT_MS),
    });

    recordExternalApiCall({
      provider: "kakao",
      endpoint: "thumb_hires",
      ok: response.ok,
      status: response.status,
      latencyMs: Date.now() - startedAt,
    });

    if (!response.ok) {
      return res.status(502).json({
        code: "upstream_error",
        error: "Failed to resolve high-resolution thumbnail",
      });
    }

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : null;

    const rawThumb =
      (data?.documents || []).find(
        (doc) => typeof doc?.thumbnail === "string" && doc.thumbnail.trim(),
      )?.thumbnail ?? null;

    const upgraded = rawThumb ? upgradeKakaoThumbUrl(rawThumb) : null;

    if (hiresThumbCache.size >= MAX_HIRES_CACHE_ENTRIES) {
      hiresThumbCache.clear();
    }
    hiresThumbCache.set(isbn, {
      image: upgraded,
      expiresAt:
        Date.now() + (upgraded ? HIRES_CACHE_TTL_MS : HIRES_MISS_CACHE_TTL_MS),
    });

    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.json({ image: upgraded });
  } catch (err) {
    if (err?.name === "TimeoutError") {
      return res.status(504).json({
        code: "upstream_timeout",
        error: "High-resolution thumbnail lookup timed out",
      });
    }
    return res.status(502).json({
      code: "thumb_hires_error",
      error: "Failed to resolve high-resolution thumbnail",
    });
  }
});
