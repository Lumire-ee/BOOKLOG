import crypto from "node:crypto";
import { getSupabaseAdmin } from "../supabaseAdmin.js";

const TOKEN_CACHE_TTL_MS = 60_000;
const MAX_TOKEN_CACHE_ENTRIES = 500;

/** @type {Map<string, { user: unknown, expiresAt: number }>} */
const tokenUserCache = new Map();

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function getJwtExpMs(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    );
    return typeof payload?.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      code: "missing_bearer_token",
      error: "Missing bearer token",
    });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      code: "missing_access_token",
      error: "Missing access token",
    });
    return;
  }

  const now = Date.now();
  const cacheKey = hashToken(token);
  const cached = tokenUserCache.get(cacheKey);
  if (cached) {
    if (cached.expiresAt > now) {
      req.user = cached.user;
      next();
      return;
    }
    tokenUserCache.delete(cacheKey);
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({
      code: "invalid_access_token",
      error: "Invalid access token",
    });
    return;
  }

  const jwtExpMs = getJwtExpMs(token);
  const expiresAt =
    jwtExpMs !== null
      ? Math.min(now + TOKEN_CACHE_TTL_MS, jwtExpMs - 5_000)
      : now + TOKEN_CACHE_TTL_MS;

  if (expiresAt > now) {
    if (tokenUserCache.size >= MAX_TOKEN_CACHE_ENTRIES) {
      const oldestKey = tokenUserCache.keys().next().value;
      if (oldestKey !== undefined) tokenUserCache.delete(oldestKey);
    }
    tokenUserCache.set(cacheKey, { user: data.user, expiresAt });
  }

  req.user = data.user;
  next();
}
