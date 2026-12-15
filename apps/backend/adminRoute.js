import express from "express";
import { getSupabaseAdmin } from "./supabaseAdmin.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { isAdminUser, requireAdmin } from "./middleware/requireAdmin.js";
import { getOpsLogs, recordAuditLog } from "./opsLogStore.js";
import {
  getApiMetricsSnapshot,
  recordExternalApiCall,
} from "./apiMetricsStore.js";
import { clearSearchCache, getSearchCacheStats } from "./bookSearchRoute.js";
import { clearDiscoverCache, getDiscoverCacheStats } from "./discoverRoute.js";
import { clearNearbyCache, getNearbyCacheStats } from "./nearbyLibraryRoute.js";
import { lookupPageCountByIsbn } from "./pageCountLookup.js";

export const adminRoute = express.Router();

const DATA4LIB_HEALTH_TIMEOUT_MS = 3_000;
const THUMB_SYNC_TIMEOUT_MS = 10_000;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_GENRE_LENGTH = 50;
const MAX_KDC_LENGTH = 20;
const MAX_PAGE_COUNT = 50_000;

const BOOK_EXTENDED_COLUMNS =
  "id, isbn, title, author, publisher, thumbnail, page_count, kdc_code, genre, description, created_at";
const BOOK_BASIC_COLUMNS =
  "id, isbn, title, author, publisher, thumbnail, page_count, created_at";

const BOOK_STATUSES = ["to_read", "reading", "completed", "quit"];
const ALLOWED_BOOK_FILTERS = new Set(["all", "external_thumb", "missing_meta"]);
const ALLOWED_CACHE_TARGETS = new Set(["all", "search", "discover", "nearby"]);

adminRoute.use("/admin", requireAuth, requireAdmin);

function isMissingColumnError(error) {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204";
}

function isOwnStoragePublicUrl(src) {
  if (typeof src !== "string" || !src.trim()) return false;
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

function parseLimit(raw, defaultValue, maxValue) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1) return defaultValue;
  return Math.min(Math.trunc(parsed), maxValue);
}

async function checkData4LibraryHealth() {
  const authKey = process.env.DATA4LIBRARY_API_KEY?.trim();
  if (!authKey) {
    return {
      configured: false,
      status: "not_configured",
      latencyMs: null,
      detail: null,
    };
  }

  const startedAt = Date.now();
  try {
    const url = new URL("http://data4library.kr/api/libSrch");
    url.searchParams.set("authKey", authKey);
    url.searchParams.set("pageSize", "1");
    url.searchParams.set("format", "json");

    const response = await fetch(url, {
      signal: AbortSignal.timeout(DATA4LIB_HEALTH_TIMEOUT_MS),
    });
    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      recordExternalApiCall({
        provider: "data4library",
        endpoint: "libSrch",
        ok: false,
        status: response.status,
        latencyMs,
      });
      return {
        configured: true,
        status: "error",
        latencyMs,
        detail: `HTTP ${response.status}`,
      };
    }

    const data = await response.json();
    const apiError = data?.response?.error;
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "libSrch",
      ok: !apiError,
      status: response.status,
      latencyMs,
    });
    if (apiError) {
      const errorText = String(apiError);
      const errCode = String(data?.response?.errCode || "");
      const isPending =
        /승인|인증|auth|key/i.test(errorText) ||
        errCode === "401" ||
        errCode === "403";
      return {
        configured: true,
        status: isPending ? "pending_approval" : "error",
        latencyMs,
        detail: errCode ? `${errCode}: ${errorText}` : errorText,
      };
    }

    return {
      configured: true,
      status: "live",
      latencyMs,
      detail: null,
    };
  } catch (err) {
    return {
      configured: true,
      status: "error",
      latencyMs: Date.now() - startedAt,
      detail:
        err?.name === "TimeoutError"
          ? "Timeout (3s)"
          : err?.message || "Request failed",
    };
  }
}

// 1. GET /api/admin/overview
adminRoute.get("/admin/overview", async (_req, res) => {
  try {
    const supabaseAdmin = getSupabaseAdmin();

    const [
      usersResult,
      booksCountResult,
      userBooksTotalResult,
      ...statusResults
    ] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      supabaseAdmin.from("books").select("id", { count: "exact", head: true }),
      supabaseAdmin
        .from("user_books")
        .select("id", { count: "exact", head: true }),
      ...BOOK_STATUSES.map((status) =>
        supabaseAdmin
          .from("user_books")
          .select("id", { count: "exact", head: true })
          .eq("status", status),
      ),
    ]);

    if (usersResult.error) {
      console.error(
        "[adminRoute] overview listUsers error:",
        usersResult.error,
      );
      return res.status(502).json({
        code: "overview_users_failed",
        error: "사용자 통계를 불러오지 못했습니다.",
      });
    }
    if (booksCountResult.error) {
      console.error(
        "[adminRoute] overview books error:",
        booksCountResult.error,
      );
      return res.status(502).json({
        code: "overview_books_failed",
        error: "도서 통계를 불러오지 못했습니다.",
      });
    }
    if (userBooksTotalResult.error) {
      console.error(
        "[adminRoute] overview user_books error:",
        userBooksTotalResult.error,
      );
      return res.status(502).json({
        code: "overview_user_books_failed",
        error: "독서 기록 통계를 불러오지 못했습니다.",
      });
    }

    const users = usersResult.data?.users ?? [];
    const now = Date.now();
    const ms7Days = 7 * 24 * 60 * 60 * 1000;
    const ms30Days = 30 * 24 * 60 * 60 * 1000;

    let last7Days = 0;
    let last30Days = 0;
    for (const user of users) {
      const createdMs = Date.parse(user.created_at ?? "");
      if (!Number.isFinite(createdMs)) continue;
      const ageMs = now - createdMs;
      if (ageMs <= ms7Days) last7Days += 1;
      if (ageMs <= ms30Days) last30Days += 1;
    }

    const byStatus = {
      to_read: 0,
      reading: 0,
      completed: 0,
      quit: 0,
    };
    BOOK_STATUSES.forEach((status, idx) => {
      const result = statusResults[idx];
      if (!result.error && typeof result.count === "number") {
        byStatus[status] = result.count;
      }
    });

    return res.json({
      users: {
        total: users.length,
        last7Days,
        last30Days,
      },
      books: {
        total: booksCountResult.count ?? 0,
      },
      userBooks: {
        total: userBooksTotalResult.count ?? 0,
        byStatus,
      },
    });
  } catch (err) {
    console.error("[adminRoute] GET /admin/overview error:", err);
    return res.status(500).json({
      code: "overview_error",
      error: "어드민 개요 통계를 조회하지 못했습니다.",
    });
  }
});

// 2. GET /api/admin/health
adminRoute.get("/admin/health", async (_req, res) => {
  const supabaseAdmin = getSupabaseAdmin();

  const dbPingPromise = (async () => {
    const startedAt = Date.now();
    try {
      const { count, error } = await supabaseAdmin
        .from("books")
        .select("id", { count: "exact", head: true });
      const latencyMs = Date.now() - startedAt;
      if (error) {
        return {
          ok: false,
          latencyMs,
          bookCount: null,
          error: error.message,
        };
      }
      return {
        ok: true,
        latencyMs,
        bookCount: count ?? 0,
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        bookCount: null,
        error: err?.message || "DB ping failed",
      };
    }
  })();

  const [supabaseHealth, data4libraryHealth] = await Promise.all([
    dbPingPromise,
    checkData4LibraryHealth(),
  ]);

  const searchCache = getSearchCacheStats();
  const discoverRaw = getDiscoverCacheStats();
  const nearbyCache = getNearbyCacheStats();
  const memoryMb =
    Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10;

  const uptimeSeconds = Math.floor(process.uptime());

  return res.json({
    status: supabaseHealth.ok ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    supabase: supabaseHealth,
    kakao: {
      configured: Boolean(process.env.KAKAO_REST_API_KEY?.trim()),
    },
    data4library: data4libraryHealth,
    runtime: {
      uptimeSeconds,
      memoryMb,
    },
    caches: {
      search: searchCache,
      discover: {
        discoverSize: discoverRaw.discoverSize,
        genreSize: discoverRaw.genreSize,
      },
      nearby: nearbyCache,
    },
  });
});

// 3. POST /api/admin/cache/flush
adminRoute.post("/admin/cache/flush", (req, res) => {
  const rawTarget = req.body?.target;
  const target =
    typeof rawTarget === "string" && rawTarget.trim()
      ? rawTarget.trim()
      : "all";

  if (!ALLOWED_CACHE_TARGETS.has(target)) {
    return res.status(400).json({
      code: "invalid_cache_target",
      error: "target은 all, search, discover, nearby 중 하나여야 합니다.",
    });
  }

  const cleared = {
    search: 0,
    discover: 0,
    nearby: 0,
  };

  if (target === "all" || target === "search") {
    cleared.search = clearSearchCache();
  }
  if (target === "all" || target === "discover") {
    cleared.discover = clearDiscoverCache();
  }
  if (target === "all" || target === "nearby") {
    cleared.nearby = clearNearbyCache();
  }

  recordAuditLog({
    actorEmail: req.user?.email,
    action: "cache_flush",
    target,
    detail: cleared,
  });

  return res.json({
    ok: true,
    cleared,
  });
});

// 4. GET /api/admin/books?filter=all|external_thumb|missing_meta&limit=30
adminRoute.get("/admin/books", async (req, res) => {
  const rawFilter =
    typeof req.query.filter === "string" ? req.query.filter.trim() : "all";
  const filter = ALLOWED_BOOK_FILTERS.has(rawFilter) ? rawFilter : "all";
  const limit = parseLimit(req.query.limit, 30, 100);
  const fetchLimit = filter === "all" ? limit : Math.min(limit * 5, 300);

  try {
    const supabaseAdmin = getSupabaseAdmin();

    let hasExtendedColumns = true;
    let { data, error } = await supabaseAdmin
      .from("books")
      .select(BOOK_EXTENDED_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(fetchLimit);

    if (error && isMissingColumnError(error)) {
      hasExtendedColumns = false;
      const fallback = await supabaseAdmin
        .from("books")
        .select(BOOK_BASIC_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(fetchLimit);
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      console.error("[adminRoute] GET /admin/books error:", error);
      return res.status(502).json({
        code: "admin_books_fetch_failed",
        error: "도서 목록을 불러오지 못했습니다.",
      });
    }

    const mapped = (data ?? []).map((book) => ({
      id: book.id,
      isbn: book.isbn ?? null,
      title: book.title ?? "",
      author: book.author ?? "",
      publisher: book.publisher ?? null,
      thumbnail: book.thumbnail ?? null,
      page_count: book.page_count ?? null,
      kdc_code: hasExtendedColumns ? (book.kdc_code ?? null) : null,
      genre: hasExtendedColumns ? (book.genre ?? null) : null,
      description: hasExtendedColumns ? (book.description ?? null) : null,
      created_at: book.created_at ?? null,
      isStorageThumbnail: isOwnStoragePublicUrl(book.thumbnail),
    }));

    const filtered = mapped.filter((book) => {
      if (filter === "external_thumb") {
        return (
          Boolean(book.thumbnail && book.thumbnail.trim()) &&
          !book.isStorageThumbnail
        );
      }
      if (filter === "missing_meta") {
        if (!hasExtendedColumns) {
          return !book.page_count;
        }
        return (
          !book.genre || !book.kdc_code || !book.page_count || !book.description
        );
      }
      return true;
    });

    return res.json({
      items: filtered.slice(0, limit),
      hasExtendedColumns,
    });
  } catch (err) {
    console.error("[adminRoute] GET /admin/books unexpected error:", err);
    return res.status(500).json({
      code: "admin_books_error",
      error: "도서 목록 조회 중 오류가 발생했습니다.",
    });
  }
});

// 5. PATCH /api/admin/books/:bookId
adminRoute.patch("/admin/books/:bookId", async (req, res) => {
  const bookId =
    typeof req.params.bookId === "string" ? req.params.bookId.trim() : "";
  if (!bookId) {
    return res.status(400).json({
      code: "invalid_book_id",
      error: "유효한 도서 ID가 필요합니다.",
    });
  }

  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      code: "invalid_payload",
      error: "요청 본문은 JSON 객체여야 합니다.",
    });
  }

  const updatePayload = {};

  if (Object.prototype.hasOwnProperty.call(body, "genre")) {
    if (body.genre === null || body.genre === "") {
      updatePayload.genre = null;
    } else if (typeof body.genre === "string") {
      const trimmed = body.genre.trim();
      if (trimmed.length > MAX_GENRE_LENGTH) {
        return res.status(400).json({
          code: "invalid_genre",
          error: `장르는 최대 ${MAX_GENRE_LENGTH}자까지 입력할 수 있습니다.`,
        });
      }
      updatePayload.genre = trimmed || null;
    } else {
      return res.status(400).json({
        code: "invalid_genre",
        error: "genre는 문자열 또는 null이어야 합니다.",
      });
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "kdc_code")) {
    if (body.kdc_code === null || body.kdc_code === "") {
      updatePayload.kdc_code = null;
    } else if (typeof body.kdc_code === "string") {
      const trimmed = body.kdc_code.trim();
      if (
        trimmed.length > MAX_KDC_LENGTH ||
        (trimmed && !/^[0-9]+(\.[0-9]+)?$/.test(trimmed))
      ) {
        return res.status(400).json({
          code: "invalid_kdc_code",
          error: "kdc_code는 숫자 형식(예: 8, 813.7)이어야 합니다.",
        });
      }
      updatePayload.kdc_code = trimmed || null;
    } else {
      return res.status(400).json({
        code: "invalid_kdc_code",
        error: "kdc_code는 문자열 또는 null이어야 합니다.",
      });
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "page_count")) {
    if (body.page_count === null || body.page_count === "") {
      updatePayload.page_count = null;
    } else {
      const parsed = Number(body.page_count);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_PAGE_COUNT) {
        return res.status(400).json({
          code: "invalid_page_count",
          error: `page_count는 0 이상 ${MAX_PAGE_COUNT} 이하의 정수여야 합니다.`,
        });
      }
      updatePayload.page_count = parsed;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "description")) {
    if (body.description === null || body.description === "") {
      updatePayload.description = null;
    } else if (typeof body.description === "string") {
      const trimmed = body.description.trim();
      if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
        return res.status(400).json({
          code: "invalid_description",
          error: `description은 최대 ${MAX_DESCRIPTION_LENGTH}자까지 입력할 수 있습니다.`,
        });
      }
      updatePayload.description = trimmed || null;
    } else {
      return res.status(400).json({
        code: "invalid_description",
        error: "description은 문자열 또는 null이어야 합니다.",
      });
    }
  }

  if (Object.keys(updatePayload).length === 0) {
    return res.status(400).json({
      code: "empty_update",
      error:
        "수정할 항목(genre, kdc_code, page_count, description)이 없습니다.",
    });
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .from("books")
      .update(updatePayload)
      .eq("id", bookId)
      .select(BOOK_EXTENDED_COLUMNS)
      .maybeSingle();

    if (error) {
      if (isMissingColumnError(error)) {
        return res.status(400).json({
          code: "missing_columns",
          error:
            "도서 확장 메타데이터 컬럼(genre, kdc_code, description)이 아직 DB에 생성되지 않았습니다. 마이그레이션을 먼저 적용해주세요.",
        });
      }
      console.error("[adminRoute] PATCH /admin/books error:", error);
      return res.status(502).json({
        code: "book_update_failed",
        error: "도서 메타데이터를 수정하지 못했습니다.",
      });
    }

    if (!data) {
      return res.status(404).json({
        code: "book_not_found",
        error: "해당 도서를 찾을 수 없습니다.",
      });
    }

    recordAuditLog({
      actorEmail: req.user?.email,
      action: "book_update",
      target: bookId,
      detail: updatePayload,
    });

    return res.json({
      item: {
        ...data,
        isStorageThumbnail: isOwnStoragePublicUrl(data.thumbnail),
      },
    });
  } catch (err) {
    console.error("[adminRoute] PATCH /admin/books unexpected error:", err);
    return res.status(500).json({
      code: "book_update_error",
      error: "도서 수정 중 오류가 발생했습니다.",
    });
  }
});

// 6. POST /api/admin/books/:bookId/sync-thumb
adminRoute.post("/admin/books/:bookId/sync-thumb", async (req, res) => {
  const bookId =
    typeof req.params.bookId === "string" ? req.params.bookId.trim() : "";
  if (!bookId) {
    return res.status(400).json({
      code: "invalid_book_id",
      error: "유효한 도서 ID가 필요합니다.",
    });
  }

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: book, error: fetchError } = await supabaseAdmin
      .from("books")
      .select("id, title, thumbnail")
      .eq("id", bookId)
      .maybeSingle();

    if (fetchError) {
      console.error("[adminRoute] sync-thumb fetch error:", fetchError);
      return res.status(502).json({
        code: "book_fetch_failed",
        error: "도서 정보를 불러오지 못했습니다.",
      });
    }

    if (!book) {
      return res.status(404).json({
        code: "book_not_found",
        error: "해당 도서를 찾을 수 없습니다.",
      });
    }

    const originalThumb =
      typeof book.thumbnail === "string" ? book.thumbnail.trim() : "";
    if (!originalThumb) {
      return res.status(400).json({
        code: "no_thumbnail",
        error: "동기화할 썸네일 URL이 없습니다.",
      });
    }

    if (isOwnStoragePublicUrl(originalThumb)) {
      return res.json({
        ok: true,
        alreadySynced: true,
        thumbnail: originalThumb,
      });
    }

    const port = Number(process.env.PORT ?? 5000);
    const thumbProxyUrl = `http://127.0.0.1:${port}/api/thumb?src=${encodeURIComponent(originalThumb)}`;

    const proxyResponse = await fetch(thumbProxyUrl, {
      redirect: "manual",
      signal: AbortSignal.timeout(THUMB_SYNC_TIMEOUT_MS),
    });

    if (proxyResponse.status < 300 || proxyResponse.status >= 400) {
      let errPayload = null;
      try {
        errPayload = await proxyResponse.json();
      } catch {
        // non-json response
      }
      return res
        .status(proxyResponse.status >= 400 ? proxyResponse.status : 502)
        .json({
          code: errPayload?.code || "thumb_sync_failed",
          error:
            errPayload?.error ||
            "외부 썸네일을 Storage로 동기화하지 못했습니다.",
        });
    }

    const syncedUrl = proxyResponse.headers.get("location");
    if (!syncedUrl) {
      return res.status(502).json({
        code: "thumb_sync_no_location",
        error: "동기화된 썸네일 URL을 확인하지 못했습니다.",
      });
    }

    const { error: updateError } = await supabaseAdmin
      .from("books")
      .update({ thumbnail: syncedUrl })
      .eq("id", bookId);

    if (updateError) {
      console.error("[adminRoute] sync-thumb update error:", updateError);
      return res.status(502).json({
        code: "thumb_db_update_failed",
        error: "Storage 업로드는 완료되었으나 DB 썸네일 갱신에 실패했습니다.",
      });
    }

    recordAuditLog({
      actorEmail: req.user?.email,
      action: "book_sync_thumb",
      target: bookId,
      detail: {
        title: book.title,
        from: originalThumb,
        to: syncedUrl,
      },
    });

    return res.json({
      ok: true,
      alreadySynced: false,
      thumbnail: syncedUrl,
    });
  } catch (err) {
    if (err?.name === "TimeoutError") {
      return res.status(504).json({
        code: "thumb_sync_timeout",
        error: "썸네일 동기화 요청 시간이 초과되었습니다.",
      });
    }
    console.error(
      "[adminRoute] POST /admin/books/:bookId/sync-thumb error:",
      err,
    );
    return res.status(500).json({
      code: "thumb_sync_error",
      error: "썸네일 동기화 중 오류가 발생했습니다.",
    });
  }
});

// 7. GET /api/admin/users?limit=50
adminRoute.get("/admin/users", async (req, res) => {
  const limit = parseLimit(req.query.limit, 50, 200);

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: listData, error: listError } =
      await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });

    if (listError) {
      console.error(
        "[adminRoute] GET /admin/users listUsers error:",
        listError,
      );
      return res.status(502).json({
        code: "admin_users_fetch_failed",
        error: "사용자 목록을 불러오지 못했습니다.",
      });
    }

    const sortedUsers = [...(listData?.users ?? [])].sort((a, b) => {
      const timeA = Date.parse(a.created_at ?? "") || 0;
      const timeB = Date.parse(b.created_at ?? "") || 0;
      return timeB - timeA;
    });

    const slicedUsers = sortedUsers.slice(0, limit);
    const userIds = slicedUsers.map((u) => u.id);

    const nicknameMap = new Map();
    const bookCountMap = new Map();

    if (userIds.length > 0) {
      const [profilesResult, userBooksResult] = await Promise.all([
        supabaseAdmin
          .from("profiles")
          .select("user_id, nickname")
          .in("user_id", userIds),
        // 프라이버시 보호: notes_md 등 본문 컬럼은 절대 조회하지 않고 user_id만 조회
        supabaseAdmin
          .from("user_books")
          .select("user_id")
          .in("user_id", userIds),
      ]);

      if (!profilesResult.error && Array.isArray(profilesResult.data)) {
        for (const row of profilesResult.data) {
          nicknameMap.set(row.user_id, row.nickname ?? null);
        }
      }

      if (!userBooksResult.error && Array.isArray(userBooksResult.data)) {
        for (const row of userBooksResult.data) {
          const prev = bookCountMap.get(row.user_id) ?? 0;
          bookCountMap.set(row.user_id, prev + 1);
        }
      }
    }

    const items = slicedUsers.map((user) => ({
      id: user.id,
      email: user.email ?? null,
      nickname: nicknameMap.get(user.id) ?? null,
      createdAt: user.created_at ?? null,
      lastSignInAt: user.last_sign_in_at ?? null,
      bookCount: bookCountMap.get(user.id) ?? 0,
      isAdmin: isAdminUser(user),
    }));

    return res.json({
      items,
      total: sortedUsers.length,
    });
  } catch (err) {
    console.error("[adminRoute] GET /admin/users unexpected error:", err);
    return res.status(500).json({
      code: "admin_users_error",
      error: "사용자 목록 조회 중 오류가 발생했습니다.",
    });
  }
});

// 8. GET /api/admin/logs
adminRoute.get("/admin/logs", (req, res) => {
  const limit = parseLimit(req.query.limit, 100, 200);
  return res.json(getOpsLogs(limit));
});

// 9. GET /api/admin/metrics
adminRoute.get("/admin/metrics", (req, res) => {
  const windowMinutes = parseLimit(req.query.windowMinutes, 30, 60);
  return res.json(getApiMetricsSnapshot(windowMinutes));
});

// 10. POST /api/admin/books/backfill-page-count
adminRoute.post("/admin/books/backfill-page-count", async (req, res) => {
  const limit = parseLimit(req.body?.limit, 20, 30);

  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: candidates, error: fetchError } = await supabaseAdmin
      .from("books")
      .select("id, isbn, title, page_count")
      .is("page_count", null)
      .not("isbn", "is", null)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (fetchError) {
      console.error(
        "[adminRoute] backfill-page-count fetch error:",
        fetchError,
      );
      return res.status(502).json({
        code: "backfill_fetch_failed",
        error: "페이지가 누락된 도서 목록을 불러오지 못했습니다.",
      });
    }

    const books = Array.isArray(candidates) ? candidates : [];
    let updated = 0;
    let skipped = 0;
    const details = [];

    for (const book of books) {
      const rawIsbn = typeof book.isbn === "string" ? book.isbn.trim() : "";
      if (!rawIsbn) {
        skipped += 1;
        details.push({
          bookId: book.id,
          title: book.title ?? "",
          isbn: book.isbn ?? null,
          pageCount: null,
          source: null,
        });
        continue;
      }

      const found = await lookupPageCountByIsbn(rawIsbn);
      if (!found?.pageCount) {
        skipped += 1;
        details.push({
          bookId: book.id,
          title: book.title ?? "",
          isbn: rawIsbn,
          pageCount: null,
          source: null,
        });
        continue;
      }

      const { error: updateError } = await supabaseAdmin
        .from("books")
        .update({ page_count: found.pageCount })
        .eq("id", book.id)
        .is("page_count", null);

      if (updateError) {
        console.warn(
          `[adminRoute] backfill-page-count update failed for ${book.id}:`,
          updateError,
        );
        skipped += 1;
        details.push({
          bookId: book.id,
          title: book.title ?? "",
          isbn: rawIsbn,
          pageCount: null,
          source: null,
        });
        continue;
      }

      updated += 1;
      details.push({
        bookId: book.id,
        title: book.title ?? "",
        isbn: rawIsbn,
        pageCount: found.pageCount,
        source: found.source,
      });
    }

    recordAuditLog({
      actorEmail: req.user?.email,
      action: "book_backfill_page_count",
      target: "books",
      detail: {
        processed: books.length,
        updated,
        skipped,
      },
    });

    return res.json({
      ok: true,
      processed: books.length,
      updated,
      skipped,
      details,
    });
  } catch (err) {
    console.error(
      "[adminRoute] POST /admin/books/backfill-page-count unexpected error:",
      err,
    );
    return res.status(500).json({
      code: "backfill_error",
      error: "누락 페이지 자동 채우기 중 오류가 발생했습니다.",
    });
  }
});
