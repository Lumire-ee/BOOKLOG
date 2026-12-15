import { supabase } from "@/lib/supabaseClient";
import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";
import { ApiError, fetchJson } from "@/shared/utils/fetchJson";

export class AdminForbiddenError extends Error {
  readonly status = 403;

  constructor(message = "관리자 권한이 필요합니다.") {
    super(message);
    this.name = "AdminForbiddenError";
  }
}

export function isAdminForbiddenError(
  error: unknown,
): error is AdminForbiddenError {
  return (
    error instanceof AdminForbiddenError ||
    (error instanceof ApiError && error.status === 403)
  );
}

export type AdminOverviewResponse = {
  users: {
    total: number;
    last7Days: number;
    last30Days: number;
  };
  books: {
    total: number;
  };
  userBooks: {
    total: number;
    byStatus: {
      to_read: number;
      reading: number;
      completed: number;
      quit: number;
    };
  };
};

export type Data4LibraryStatus =
  "live" | "pending_approval" | "error" | "not_configured";

export type AdminHealthResponse = {
  supabase: {
    ok: boolean;
    latencyMs: number;
  };
  kakao: {
    configured: boolean;
  };
  data4library: {
    configured: boolean;
    status: Data4LibraryStatus;
    detail?: string;
  };
  runtime: {
    uptimeSeconds: number;
    memoryMb: number;
  };
  caches: {
    search: {
      size: number;
      maxSize: number;
    };
    discover: {
      discoverSize: number;
      genreSize: number;
    };
    nearby: {
      size: number;
      maxSize: number;
    };
  };
};

export type CacheFlushTarget = "all" | "search" | "discover" | "nearby";

export type AdminCacheFlushResponse = {
  ok: boolean;
  cleared: Record<string, number> | number | string[];
};

export type AdminBookFilter = "all" | "external_thumb" | "missing_meta";

export type AdminBookItem = {
  id: string;
  isbn: string;
  title: string;
  author: string | null;
  publisher: string | null;
  thumbnail: string | null;
  page_count: number | null;
  kdc_code?: string | null;
  genre?: string | null;
  description?: string | null;
  created_at: string;
  isStorageThumbnail: boolean;
};

export type AdminBooksResponse = {
  items: AdminBookItem[];
  hasExtendedColumns: boolean;
};

export type AdminBookPatch = {
  genre?: string | null;
  kdc_code?: string | null;
  page_count?: number | null;
  description?: string | null;
};

export type AdminSyncThumbResponse = {
  ok: boolean;
  thumbnail: string | null;
};

export type AdminBackfillPageCountResponse = {
  ok: boolean;
  processed: number;
  updated: number;
  skipped: number;
  details: Array<{
    bookId: string;
    title: string;
    isbn: string | null;
    pageCount: number | null;
    source: string | null;
  }>;
};

export type AdminUserItem = {
  id: string;
  email: string | null;
  nickname: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  bookCount: number;
  isAdmin: boolean;
};

export type AdminUsersResponse = {
  items: AdminUserItem[];
};

export type AdminErrorLogItem = {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  status: number;
  code: string | null;
  message: string;
};

export type AdminAuditLogItem = {
  id: string;
  timestamp: string;
  actorEmail: string | null;
  action: string;
  target: string | null;
  detail: string | null;
};

export type AdminLogsResponse = {
  errors: AdminErrorLogItem[];
  audits: AdminAuditLogItem[];
};

export type AdminApiProviderMetric = {
  provider: string;
  label: string;
  dailyLimitHint: number | null;
  total: number;
  today: number;
  last5m: number;
  last1h: number;
  errors: number;
  cacheHits: number;
  cacheHitsToday: number;
};

export type AdminApiEndpointMetric = {
  provider: string;
  providerLabel: string;
  endpoint: string;
  total: number;
  today: number;
  last5m: number;
  last1h: number;
  success: number;
  errors: number;
  cacheHits: number;
  cacheHitsToday: number;
  avgLatencyMs: number;
  lastStatus: number | null;
  lastCalledAt: string | null;
};

export type AdminRouteMetric = {
  method: string;
  path: string;
  total: number;
  today: number;
  last5m: number;
  status2xx: number;
  status4xx: number;
  status5xx: number;
  avgLatencyMs: number;
  lastCalledAt: string | null;
};

export type AdminMetricsTimelinePoint = {
  minuteKey: string;
  label: string;
  externalCalls: number;
  cacheHits: number;
  errors: number;
  routeRequests: number;
};

export type AdminApiMetricsResponse = {
  startedAt: string;
  collectedAt: string;
  todayDateKst: string;
  summary: {
    totalExternal: number;
    todayExternal: number;
    last5mExternal: number;
    totalErrors: number;
    errorRate: number;
    totalCacheHits: number;
    todayCacheHits: number;
    cacheHitRate: number;
  };
  providers: AdminApiProviderMetric[];
  endpoints: AdminApiEndpointMetric[];
  routes: AdminRouteMetric[];
  timeline: AdminMetricsTimelinePoint[];
};

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error("로그인이 필요합니다.");
  }

  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

async function adminFetchJson<T>(
  path: string,
  init: RequestInit = {},
  label = "Admin request",
): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const url = new URL(path, API_BASE_URL);

  try {
    return await fetchJson<T>(
      url,
      {
        ...init,
        headers: {
          ...authHeaders,
          ...(init.headers ?? {}),
        },
      },
      label,
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      throw new AdminForbiddenError(
        error.message || "관리자 권한이 필요합니다.",
      );
    }
    throw error;
  }
}

export function fetchAdminOverview(): Promise<AdminOverviewResponse> {
  return adminFetchJson<AdminOverviewResponse>(
    "/api/admin/overview",
    { method: "GET" },
    "Fetch admin overview",
  );
}

export function fetchAdminHealth(): Promise<AdminHealthResponse> {
  return adminFetchJson<AdminHealthResponse>(
    "/api/admin/health",
    { method: "GET" },
    "Fetch admin health",
  );
}

export function flushAdminCache(
  target: CacheFlushTarget,
): Promise<AdminCacheFlushResponse> {
  return adminFetchJson<AdminCacheFlushResponse>(
    "/api/admin/cache/flush",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ target }),
    },
    "Flush admin cache",
  );
}

export function fetchAdminBooks(
  filter: AdminBookFilter,
  limit = 30,
): Promise<AdminBooksResponse> {
  const params = new URLSearchParams({
    filter,
    limit: String(limit),
  });
  return adminFetchJson<AdminBooksResponse>(
    `/api/admin/books?${params.toString()}`,
    { method: "GET" },
    "Fetch admin books",
  );
}

export function updateAdminBook(
  bookId: string,
  patch: AdminBookPatch,
): Promise<AdminBookItem> {
  return adminFetchJson<AdminBookItem>(
    `/api/admin/books/${encodeURIComponent(bookId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(patch),
    },
    "Update admin book",
  );
}

export function syncAdminBookThumbnail(
  bookId: string,
): Promise<AdminSyncThumbResponse> {
  return adminFetchJson<AdminSyncThumbResponse>(
    `/api/admin/books/${encodeURIComponent(bookId)}/sync-thumb`,
    { method: "POST" },
    "Sync admin book thumbnail",
  );
}

export function backfillAdminBookPageCounts(
  limit = 20,
): Promise<AdminBackfillPageCountResponse> {
  return adminFetchJson<AdminBackfillPageCountResponse>(
    "/api/admin/books/backfill-page-count",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ limit }),
    },
    "Backfill admin book page counts",
  );
}

export function fetchAdminUsers(limit = 50): Promise<AdminUsersResponse> {
  const params = new URLSearchParams({ limit: String(limit) });
  return adminFetchJson<AdminUsersResponse>(
    `/api/admin/users?${params.toString()}`,
    { method: "GET" },
    "Fetch admin users",
  );
}

export function fetchAdminLogs(): Promise<AdminLogsResponse> {
  return adminFetchJson<AdminLogsResponse>(
    "/api/admin/logs",
    { method: "GET" },
    "Fetch admin logs",
  );
}

export function fetchAdminMetrics(
  windowMinutes = 30,
): Promise<AdminApiMetricsResponse> {
  const params = new URLSearchParams({ windowMinutes: String(windowMinutes) });
  return adminFetchJson<AdminApiMetricsResponse>(
    `/api/admin/metrics?${params.toString()}`,
    { method: "GET" },
    "Fetch admin API metrics",
  );
}
