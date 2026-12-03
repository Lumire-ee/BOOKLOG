import crypto from "crypto";
import express from "express";
import { requireAuth } from "./middleware/requireAuth.js";

export const authCookieRoute = express.Router();

export const AUTH_COOKIE_NAME = "booklog_rt";
const COOKIE_TOKEN_PREFIX = "rt:v1";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const DEFAULT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180일
const MAX_REFRESH_TOKEN_LENGTH = 2048;
const SUPABASE_REFRESH_TIMEOUT_MS = 8_000;

function deriveCookieKey() {
  const dedicated = process.env.AUTH_COOKIE_SECRET?.trim();
  if (dedicated) {
    return crypto.createHash("sha256").update(dedicated, "utf8").digest();
  }

  const fallback = process.env.NOTES_ENCRYPTION_KEY?.trim();
  if (!fallback) {
    throw new Error(
      "AUTH_COOKIE_SECRET 또는 NOTES_ENCRYPTION_KEY 환경변수가 필요합니다.",
    );
  }

  const key = Buffer.from(fallback, "base64");
  if (key.length !== 32) {
    return crypto.createHash("sha256").update(fallback, "utf8").digest();
  }
  return key;
}

export function encryptRefreshToken(refreshToken) {
  const key = deriveCookieKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv, {
    authTagLength: AUTH_TAG_LENGTH,
  });
  const encrypted = Buffer.concat([
    cipher.update(refreshToken, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return [
    COOKIE_TOKEN_PREFIX,
    iv.toString("base64url"),
    tag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".");
}

export function decryptRefreshToken(cookieValue) {
  if (typeof cookieValue !== "string" || !cookieValue) return null;
  const parts = cookieValue.split(".");
  if (parts.length !== 4 || parts[0] !== COOKIE_TOKEN_PREFIX) {
    return null;
  }

  try {
    const key = deriveCookieKey();
    const iv = Buffer.from(parts[1], "base64url");
    const tag = Buffer.from(parts[2], "base64url");
    const encrypted = Buffer.from(parts[3], "base64url");

    if (iv.length !== IV_LENGTH || tag.length !== AUTH_TAG_LENGTH) {
      return null;
    }

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
      authTagLength: AUTH_TAG_LENGTH,
    });
    decipher.setAuthTag(tag);

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString("utf8") || null;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader) {
  const result = {};
  if (typeof cookieHeader !== "string" || !cookieHeader.trim()) {
    return result;
  }

  for (const pair of cookieHeader.split(";")) {
    const idx = pair.indexOf("=");
    if (idx <= 0) continue;
    const name = pair.slice(0, idx).trim();
    const rawValue = pair.slice(idx + 1).trim();
    if (!name) continue;
    try {
      result[name] = decodeURIComponent(rawValue);
    } catch {
      result[name] = rawValue;
    }
  }
  return result;
}

function resolveCookieMaxAge() {
  const parsed = Number(process.env.AUTH_COOKIE_MAX_AGE_SECONDS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.floor(parsed);
  }
  return DEFAULT_MAX_AGE_SECONDS;
}

function resolveSameSite() {
  const raw = process.env.AUTH_COOKIE_SAMESITE?.trim().toLowerCase();
  if (raw === "strict") return "Strict";
  if (raw === "none") return "None";
  return "Lax";
}

function isSecureRequest(req) {
  if (process.env.NODE_ENV === "production") return true;
  if (req?.secure) return true;
  const proto = String(req?.headers?.["x-forwarded-proto"] ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  return proto === "https";
}

export function buildAuthCookieHeader(value, req, { clear = false } = {}) {
  const sameSite = resolveSameSite();
  const secure = sameSite === "None" || isSecureRequest(req);
  const domain = process.env.AUTH_COOKIE_DOMAIN?.trim();
  const maxAge = clear ? 0 : resolveCookieMaxAge();

  const segments = [
    `${AUTH_COOKIE_NAME}=${clear ? "" : encodeURIComponent(value)}`,
    "Path=/api/auth",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    `SameSite=${sameSite}`,
  ];

  if (secure) {
    segments.push("Secure");
  }
  if (domain) {
    segments.push(`Domain=${domain}`);
  }

  return segments.join("; ");
}

function requireCsrfHeader(req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  const marker = req.headers["x-booklog-auth-request"];
  if (marker !== "1") {
    res.status(403).json({
      code: "csrf_header_required",
      error: "Missing X-BookLog-Auth-Request header",
    });
    return;
  }
  next();
}

async function exchangeRefreshTokenWithSupabase(refreshToken) {
  const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const apiKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !apiKey) {
    throw new Error("Supabase URL/Key 환경변수가 설정되지 않았습니다.");
  }

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    SUPABASE_REFRESH_TIMEOUT_MS,
  );

  try {
    const response = await fetch(
      `${supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: apiKey,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      return { ok: false, status: response.status };
    }

    const data = await response.json();
    if (!data?.access_token || !data?.refresh_token) {
      return { ok: false, status: 502 };
    }

    return {
      ok: true,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * POST /api/auth/session
 * 인증된 사용자의 refresh_token을 AES-256-GCM 암호화해 HttpOnly 쿠키로 저장
 */
authCookieRoute.post(
  "/auth/session",
  requireCsrfHeader,
  requireAuth,
  (req, res) => {
    const refreshToken =
      typeof req.body?.refreshToken === "string"
        ? req.body.refreshToken.trim()
        : "";

    if (!refreshToken || refreshToken.length > MAX_REFRESH_TOKEN_LENGTH) {
      res.status(400).json({
        code: "invalid_refresh_token",
        error: "Valid refreshToken is required",
      });
      return;
    }

    try {
      const encrypted = encryptRefreshToken(refreshToken);
      res.setHeader("Set-Cookie", buildAuthCookieHeader(encrypted, req));
      res.status(204).end();
    } catch (err) {
      console.error("[authCookieRoute] Failed to issue session cookie:", err);
      res.status(500).json({
        code: "cookie_issue_failed",
        error: "Failed to persist auth cookie",
      });
    }
  },
);

/**
 * POST /api/auth/refresh
 * HttpOnly 쿠키의 refresh_token으로 Supabase 세션을 재발급하고 쿠키를 회전(Rotate)
 */
authCookieRoute.post("/auth/refresh", requireCsrfHeader, async (req, res) => {
  const cookies = parseCookieHeader(req.headers.cookie);
  const rawCookie = cookies[AUTH_COOKIE_NAME];

  if (!rawCookie) {
    res.status(204).end();
    return;
  }

  const refreshToken = decryptRefreshToken(rawCookie);
  if (!refreshToken) {
    res.setHeader(
      "Set-Cookie",
      buildAuthCookieHeader("", req, { clear: true }),
    );
    res.status(204).end();
    return;
  }

  try {
    const exchanged = await exchangeRefreshTokenWithSupabase(refreshToken);
    if (!exchanged.ok) {
      if (exchanged.status === 400 || exchanged.status === 401) {
        res.setHeader(
          "Set-Cookie",
          buildAuthCookieHeader("", req, { clear: true }),
        );
      }
      res.status(204).end();
      return;
    }

    const rotatedCookie = encryptRefreshToken(exchanged.refreshToken);
    res.setHeader("Set-Cookie", buildAuthCookieHeader(rotatedCookie, req));
    res.status(200).json({
      access_token: exchanged.accessToken,
      refresh_token: exchanged.refreshToken,
    });
  } catch (err) {
    console.error("[authCookieRoute] Refresh failed:", err);
    res.status(204).end();
  }
});

/**
 * POST /api/auth/logout
 * HttpOnly 세션 쿠키 즉시 만료
 */
authCookieRoute.post("/auth/logout", requireCsrfHeader, (req, res) => {
  res.setHeader("Set-Cookie", buildAuthCookieHeader("", req, { clear: true }));
  res.status(204).end();
});
