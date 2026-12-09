import { beforeEach, describe, expect, it } from "vitest";
import {
  getApiMetricsSnapshot,
  normalizeRoutePath,
  recordExternalApiCall,
  recordRouteRequest,
  resetApiMetrics,
} from "../../apps/backend/apiMetricsStore.js";

describe("apiMetricsStore", () => {
  beforeEach(() => {
    resetApiMetrics();
  });

  it("UUID 및 숫자 경로 세그먼트를 :id로 정규화한다", () => {
    expect(
      normalizeRoutePath(
        "/api/user-books/123e4567-e89b-12d3-a456-426614174000?foo=1",
      ),
    ).toBe("/api/user-books/:id");
    expect(normalizeRoutePath("/api/admin/books/42/sync-thumb")).toBe(
      "/api/admin/books/:id/sync-thumb",
    );
  });

  it("외부 API 호출·캐시 히트·오류 및 평균 지연시간을 정확히 집계한다", () => {
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "libSrchByBook",
      ok: true,
      status: 200,
      latencyMs: 120,
    });
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "libSrchByBook",
      ok: false,
      status: 502,
      latencyMs: 280,
    });
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "libSrchByBook",
      cached: true,
    });
    recordExternalApiCall({
      provider: "kakao",
      endpoint: "book_search",
      ok: true,
      status: 200,
      latencyMs: 80,
    });

    const snapshot = getApiMetricsSnapshot(15);

    expect(snapshot.summary.totalExternal).toBe(3);
    expect(snapshot.summary.todayExternal).toBe(3);
    expect(snapshot.summary.last5mExternal).toBe(3);
    expect(snapshot.summary.totalErrors).toBe(1);
    expect(snapshot.summary.totalCacheHits).toBe(1);
    expect(snapshot.summary.cacheHitRate).toBe(25);
    expect(snapshot.timeline).toHaveLength(15);

    const d4lEndpoint = snapshot.endpoints.find(
      (ep) => ep.endpoint === "libSrchByBook",
    );
    expect(d4lEndpoint?.total).toBe(2);
    expect(d4lEndpoint?.errors).toBe(1);
    expect(d4lEndpoint?.cacheHits).toBe(1);
    expect(d4lEndpoint?.avgLatencyMs).toBe(200);
  });

  it("내부 API 라우트 요청을 집계하고 /api/admin/metrics 폴링 자체는 제외한다", () => {
    recordRouteRequest({
      method: "GET",
      path: "/api/books?query=1984",
      status: 200,
      latencyMs: 45,
    });
    recordRouteRequest({
      method: "GET",
      path: "/api/admin/metrics",
      status: 200,
      latencyMs: 2,
    });

    const snapshot = getApiMetricsSnapshot(10);
    expect(snapshot.routes).toHaveLength(1);
    expect(snapshot.routes[0]?.path).toBe("/api/books");
    expect(snapshot.routes[0]?.status2xx).toBe(1);
  });
});
