import express from "express";
import crypto from "crypto";
import { recordExternalApiCall } from "./apiMetricsStore.js";
import { getSupabaseAdmin } from "./supabaseAdmin.js";

export const thumbRoute = express.Router();

const THUMB_BUCKET = process.env.THUMB_BUCKET || "thumbnails";
const UPSTREAM_TIMEOUT_MS = 8_000;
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

  const upstream = await fetchWithValidatedRedirects(allowedSrc);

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
      return res
        .status(504)
        .json({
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
