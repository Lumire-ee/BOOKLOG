const MAX_MINUTE_BUCKETS = 60;
const FIVE_MINUTES_MS = 5 * 60 * 1000;
const ONE_HOUR_MS = 60 * 60 * 1000;
const MAX_RECENT_TIMESTAMPS = 2000;

const startedAt = new Date().toISOString();

/**
 * KST(UTC+9) 기준 YYYY-MM-DD 문자열
 */
function getKstDateKey(nowMs = Date.now()) {
  const kstDate = new Date(nowMs + 9 * 60 * 60 * 1000);
  return kstDate.toISOString().slice(0, 10);
}

/**
 * UTC 분 단위 키 (YYYY-MM-DDTHH:MM)
 */
function getMinuteBucketKey(nowMs = Date.now()) {
  const d = new Date(nowMs);
  d.setUTCSeconds(0, 0);
  return d.toISOString().slice(0, 16);
}

/**
 * 프로바이더 한글 라벨 및 참고 일일 한도
 */
const PROVIDER_META = {
  data4library: {
    label: "도서관 정보나루",
    dailyLimitHint: 30000,
  },
  kakao: {
    label: "카카오 API",
    dailyLimitHint: 30000,
  },
  thumb_cdn: {
    label: "표지 이미지 CDN",
    dailyLimitHint: null,
  },
  nl_seoji: {
    label: "국립중앙도서관 ISBN",
    dailyLimitHint: null,
  },
  google_books: {
    label: "Google Books",
    dailyLimitHint: 1000,
  },
  open_library: {
    label: "Open Library",
    dailyLimitHint: null,
  },
};

/** @type {Map<string, {
 *   provider: string,
 *   endpoint: string,
 *   total: number,
 *   today: number,
 *   todayDateKey: string,
 *   success: number,
 *   errors: number,
 *   cacheHits: number,
 *   cacheHitsToday: number,
 *   latencySumMs: number,
 *   latencyCount: number,
 *   lastCalledAt: string | null,
 *   lastStatus: number | null,
 *   recentTimestamps: number[],
 * }>} */
const externalStats = new Map();

/** @type {Map<string, {
 *   method: string,
 *   path: string,
 *   total: number,
 *   today: number,
 *   todayDateKey: string,
 *   status2xx: number,
 *   status4xx: number,
 *   status5xx: number,
 *   latencySumMs: number,
 *   lastCalledAt: string | null,
 *   recentTimestamps: number[],
 * }>} */
const routeStats = new Map();

/** @type {Map<string, {
 *   minuteKey: string,
 *   timestampMs: number,
 *   externalCalls: number,
 *   cacheHits: number,
 *   errors: number,
 *   routeRequests: number,
 * }>} */
const minuteBuckets = new Map();

function getOrCreateMinuteBucket(nowMs) {
  const minuteKey = getMinuteBucketKey(nowMs);
  let bucket = minuteBuckets.get(minuteKey);
  if (!bucket) {
    const floored = new Date(nowMs);
    floored.setUTCSeconds(0, 0);
    bucket = {
      minuteKey,
      timestampMs: floored.getTime(),
      externalCalls: 0,
      cacheHits: 0,
      errors: 0,
      routeRequests: 0,
    };
    minuteBuckets.set(minuteKey, bucket);

    // 오래된 버킷 정리
    if (minuteBuckets.size > MAX_MINUTE_BUCKETS + 5) {
      const cutoff = nowMs - (MAX_MINUTE_BUCKETS + 2) * 60 * 1000;
      for (const [key, item] of minuteBuckets.entries()) {
        if (item.timestampMs < cutoff) {
          minuteBuckets.delete(key);
        }
      }
    }
  }
  return bucket;
}

function pushTimestamp(list, nowMs) {
  list.push(nowMs);
  if (list.length > MAX_RECENT_TIMESTAMPS) {
    list.splice(0, list.length - MAX_RECENT_TIMESTAMPS);
  }
}

function countSince(list, cutoffMs) {
  let count = 0;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (list[i] >= cutoffMs) {
      count += 1;
    } else {
      break;
    }
  }
  return count;
}

function pruneOldTimestamps(list, cutoffMs) {
  let firstValidIndex = 0;
  while (firstValidIndex < list.length && list[firstValidIndex] < cutoffMs) {
    firstValidIndex += 1;
  }
  if (firstValidIndex > 0) {
    list.splice(0, firstValidIndex);
  }
}

export function normalizeRoutePath(rawPath) {
  const pathOnly = String(rawPath || "").split("?")[0];
  if (!pathOnly) return "/";

  return pathOnly
    .replace(
      /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi,
      "/:id",
    )
    .replace(/\/\d+(?=\/|$)/g, "/:id");
}

export function recordExternalApiCall({
  provider,
  endpoint,
  ok = true,
  status = null,
  latencyMs = 0,
  cached = false,
}) {
  const nowMs = Date.now();
  const todayKey = getKstDateKey(nowMs);
  const key = `${provider}:${endpoint}`;

  let entry = externalStats.get(key);
  if (!entry) {
    entry = {
      provider,
      endpoint,
      total: 0,
      today: 0,
      todayDateKey: todayKey,
      success: 0,
      errors: 0,
      cacheHits: 0,
      cacheHitsToday: 0,
      latencySumMs: 0,
      latencyCount: 0,
      lastCalledAt: null,
      lastStatus: null,
      recentTimestamps: [],
    };
    externalStats.set(key, entry);
  }

  if (entry.todayDateKey !== todayKey) {
    entry.today = 0;
    entry.cacheHitsToday = 0;
    entry.todayDateKey = todayKey;
  }

  const bucket = getOrCreateMinuteBucket(nowMs);

  if (cached) {
    entry.cacheHits += 1;
    entry.cacheHitsToday += 1;
    bucket.cacheHits += 1;
    return;
  }

  entry.total += 1;
  entry.today += 1;
  if (ok) {
    entry.success += 1;
  } else {
    entry.errors += 1;
    bucket.errors += 1;
  }

  if (
    typeof latencyMs === "number" &&
    Number.isFinite(latencyMs) &&
    latencyMs >= 0
  ) {
    entry.latencySumMs += latencyMs;
    entry.latencyCount += 1;
  }

  entry.lastCalledAt = new Date(nowMs).toISOString();
  entry.lastStatus = typeof status === "number" ? status : null;
  pushTimestamp(entry.recentTimestamps, nowMs);

  bucket.externalCalls += 1;
}

export function recordRouteRequest({ method, path, status, latencyMs = 0 }) {
  const normalizedPath = normalizeRoutePath(path);
  if (!normalizedPath.startsWith("/api/")) return;
  // 어드민 대시보드 자체 폴링 트래픽은 집계 노이즈 방지를 위해 제외
  if (normalizedPath === "/api/admin/metrics") return;

  const nowMs = Date.now();
  const todayKey = getKstDateKey(nowMs);
  const upperMethod = String(method || "GET").toUpperCase();
  const key = `${upperMethod} ${normalizedPath}`;

  let entry = routeStats.get(key);
  if (!entry) {
    entry = {
      method: upperMethod,
      path: normalizedPath,
      total: 0,
      today: 0,
      todayDateKey: todayKey,
      status2xx: 0,
      status4xx: 0,
      status5xx: 0,
      latencySumMs: 0,
      lastCalledAt: null,
      recentTimestamps: [],
    };
    routeStats.set(key, entry);
  }

  if (entry.todayDateKey !== todayKey) {
    entry.today = 0;
    entry.todayDateKey = todayKey;
  }

  entry.total += 1;
  entry.today += 1;
  if (status >= 500) {
    entry.status5xx += 1;
  } else if (status >= 400) {
    entry.status4xx += 1;
  } else {
    entry.status2xx += 1;
  }

  if (
    typeof latencyMs === "number" &&
    Number.isFinite(latencyMs) &&
    latencyMs >= 0
  ) {
    entry.latencySumMs += latencyMs;
  }
  entry.lastCalledAt = new Date(nowMs).toISOString();
  pushTimestamp(entry.recentTimestamps, nowMs);

  const bucket = getOrCreateMinuteBucket(nowMs);
  bucket.routeRequests += 1;
}

export function getApiMetricsSnapshot(windowMinutes = 30) {
  const nowMs = Date.now();
  const todayKey = getKstDateKey(nowMs);
  const cutoff5m = nowMs - FIVE_MINUTES_MS;
  const cutoff1h = nowMs - ONE_HOUR_MS;
  const safeWindow = Math.min(
    Math.max(Number(windowMinutes) || 30, 5),
    MAX_MINUTE_BUCKETS,
  );

  const endpoints = [];
  const providerSummaryMap = new Map();

  for (const [provider, meta] of Object.entries(PROVIDER_META)) {
    providerSummaryMap.set(provider, {
      provider,
      label: meta.label,
      dailyLimitHint: meta.dailyLimitHint,
      total: 0,
      today: 0,
      last5m: 0,
      last1h: 0,
      errors: 0,
      cacheHits: 0,
      cacheHitsToday: 0,
    });
  }

  let totalExternal = 0;
  let todayExternal = 0;
  let last5mExternal = 0;
  let totalErrors = 0;
  let totalCacheHits = 0;
  let todayCacheHits = 0;

  for (const entry of externalStats.values()) {
    pruneOldTimestamps(entry.recentTimestamps, cutoff1h);

    const today = entry.todayDateKey === todayKey ? entry.today : 0;
    const cacheHitsToday =
      entry.todayDateKey === todayKey ? entry.cacheHitsToday : 0;
    const last5m = countSince(entry.recentTimestamps, cutoff5m);
    const last1h = entry.recentTimestamps.length;
    const avgLatencyMs =
      entry.latencyCount > 0
        ? Math.round(entry.latencySumMs / entry.latencyCount)
        : 0;

    endpoints.push({
      provider: entry.provider,
      providerLabel: PROVIDER_META[entry.provider]?.label ?? entry.provider,
      endpoint: entry.endpoint,
      total: entry.total,
      today,
      last5m,
      last1h,
      success: entry.success,
      errors: entry.errors,
      cacheHits: entry.cacheHits,
      cacheHitsToday,
      avgLatencyMs,
      lastStatus: entry.lastStatus,
      lastCalledAt: entry.lastCalledAt,
    });

    totalExternal += entry.total;
    todayExternal += today;
    last5mExternal += last5m;
    totalErrors += entry.errors;
    totalCacheHits += entry.cacheHits;
    todayCacheHits += cacheHitsToday;

    const summary = providerSummaryMap.get(entry.provider);
    if (summary) {
      summary.total += entry.total;
      summary.today += today;
      summary.last5m += last5m;
      summary.last1h += last1h;
      summary.errors += entry.errors;
      summary.cacheHits += entry.cacheHits;
      summary.cacheHitsToday += cacheHitsToday;
    }
  }

  endpoints.sort((a, b) => b.today - a.today || b.total - a.total);

  const routes = [];
  for (const entry of routeStats.values()) {
    pruneOldTimestamps(entry.recentTimestamps, cutoff1h);
    const today = entry.todayDateKey === todayKey ? entry.today : 0;
    const last5m = countSince(entry.recentTimestamps, cutoff5m);
    const avgLatencyMs =
      entry.total > 0 ? Math.round(entry.latencySumMs / entry.total) : 0;

    routes.push({
      method: entry.method,
      path: entry.path,
      total: entry.total,
      today,
      last5m,
      status2xx: entry.status2xx,
      status4xx: entry.status4xx,
      status5xx: entry.status5xx,
      avgLatencyMs,
      lastCalledAt: entry.lastCalledAt,
    });
  }
  routes.sort((a, b) => b.today - a.today || b.total - a.total);

  // 최근 N분 연속 타임라인 생성 (호출 0건인 분도 빈 바 표시)
  const timeline = [];
  const flooredNow = new Date(nowMs);
  flooredNow.setUTCSeconds(0, 0);
  const nowMinMs = flooredNow.getTime();

  for (let i = safeWindow - 1; i >= 0; i -= 1) {
    const slotMs = nowMinMs - i * 60 * 1000;
    const minuteKey = getMinuteBucketKey(slotMs);
    const bucket = minuteBuckets.get(minuteKey);
    const kstSlot = new Date(slotMs + 9 * 60 * 60 * 1000);
    const label = kstSlot.toISOString().slice(11, 16); // HH:MM (KST)

    timeline.push({
      minuteKey,
      label,
      externalCalls: bucket?.externalCalls ?? 0,
      cacheHits: bucket?.cacheHits ?? 0,
      errors: bucket?.errors ?? 0,
      routeRequests: bucket?.routeRequests ?? 0,
    });
  }

  const totalAttempts = totalExternal + totalCacheHits;
  const cacheHitRate =
    totalAttempts > 0 ? Math.round((totalCacheHits / totalAttempts) * 100) : 0;
  const errorRate =
    totalExternal > 0
      ? Number(((totalErrors / totalExternal) * 100).toFixed(1))
      : 0;

  return {
    startedAt,
    collectedAt: new Date(nowMs).toISOString(),
    todayDateKst: todayKey,
    summary: {
      totalExternal,
      todayExternal,
      last5mExternal,
      totalErrors,
      errorRate,
      totalCacheHits,
      todayCacheHits,
      cacheHitRate,
    },
    providers: Array.from(providerSummaryMap.values()),
    endpoints,
    routes: routes.slice(0, 20),
    timeline,
  };
}

export function resetApiMetrics() {
  externalStats.clear();
  routeStats.clear();
  minuteBuckets.clear();
}
