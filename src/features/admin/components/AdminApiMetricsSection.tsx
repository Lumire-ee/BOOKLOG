import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity, AlertCircle, Pause, Play, RefreshCw } from "lucide-react";

import StateFallback from "@/components/StateFallback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchAdminMetrics,
  isAdminForbiddenError,
} from "@/features/admin/api/adminApi";
import { cn } from "@/lib/utils";

const numberFormatter = new Intl.NumberFormat("ko-KR");

function formatTimeKst(iso: string | null): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleTimeString("ko-KR", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function AdminApiMetricsSection() {
  const [autoRefresh, setAutoRefresh] = useState(true);

  const metricsQuery = useQuery({
    queryKey: ["admin", "metrics"],
    queryFn: () => fetchAdminMetrics(30),
    refetchInterval: autoRefresh ? 5_000 : false,
    retry: (failureCount, error) =>
      !isAdminForbiddenError(error) && failureCount < 1,
  });

  if (metricsQuery.isLoading) {
    return (
      <section className="space-y-3" aria-label="실시간 API 호출량 로딩 중">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="border-border-skeleton bg-bg-surface h-24 animate-pulse rounded-xl border p-4"
            />
          ))}
        </div>
        <div className="border-border-skeleton bg-bg-surface h-44 animate-pulse rounded-xl border p-4" />
      </section>
    );
  }

  if (metricsQuery.isError || !metricsQuery.data) {
    return (
      <StateFallback
        variant="card"
        tone="danger"
        role="alert"
        icon={AlertCircle}
        title="실시간 API 호출량을 불러오지 못했습니다."
        description={
          metricsQuery.error instanceof Error
            ? metricsQuery.error.message
            : "잠시 후 다시 시도해 주세요."
        }
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void metricsQuery.refetch()}
          >
            <RefreshCw className="size-3.5" />
            다시 시도
          </Button>
        }
      />
    );
  }

  const metrics = metricsQuery.data;
  const d4lProvider = metrics.providers.find(
    (p) => p.provider === "data4library",
  );
  const d4lToday = d4lProvider?.today ?? 0;
  const d4lLimit = d4lProvider?.dailyLimitHint ?? 1000;
  const d4lRatio = Math.min(100, Math.round((d4lToday / d4lLimit) * 100));

  const maxBucketTotal = Math.max(
    1,
    ...metrics.timeline.map((pt) => pt.externalCalls + pt.cacheHits),
  );

  return (
    <section aria-label="실시간 API 호출량" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="typo-heading-sm text-text-primary inline-flex items-center gap-1.5">
              <Activity
                className="text-accent-indigo size-4 shrink-0"
                aria-hidden="true"
              />
              실시간 API 호출량
            </h2>
            <Badge variant={autoRefresh ? "completed" : "secondary"}>
              {autoRefresh ? "LIVE · 5초" : "일시정지"}
            </Badge>
          </div>
          <p className="typo-caption text-text-secondary mt-0.5 tabular-nums">
            기준일 {metrics.todayDateKst} (KST) · 마지막 갱신{" "}
            {formatTimeKst(metrics.collectedAt)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAutoRefresh((prev) => !prev)}
          >
            {autoRefresh ? (
              <>
                <Pause className="size-3.5" />
                자동 갱신 중지
              </>
            ) : (
              <>
                <Play className="size-3.5" />
                자동 갱신 켜기
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void metricsQuery.refetch()}
            disabled={metricsQuery.isFetching}
          >
            <RefreshCw className="size-3.5" />
            새로고침
          </Button>
        </div>
      </div>

      {/* KPI 4카드 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4">
          <p className="typo-caption text-text-secondary">최근 5분 외부 호출</p>
          <p className="typo-heading-lg text-text-primary mt-1 tabular-nums">
            {numberFormatter.format(metrics.summary.last5mExternal)}
            <span className="typo-caption text-text-secondary ml-1 font-normal">
              건
            </span>
          </p>
          <p className="typo-caption text-text-tertiary mt-1 tabular-nums">
            오늘 누적 {numberFormatter.format(metrics.summary.todayExternal)}건
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="typo-caption text-text-secondary">
              오늘 정보나루 호출
            </p>
            <span className="typo-caption text-text-tertiary tabular-nums">
              {d4lRatio}%
            </span>
          </div>
          <p className="typo-heading-lg text-text-primary mt-1 tabular-nums">
            {numberFormatter.format(d4lToday)}
            <span className="typo-caption text-text-secondary ml-1 font-normal">
              / {numberFormatter.format(d4lLimit)}
            </span>
          </p>
          <div className="bg-bg-surface-hover mt-2 h-1.5 w-full overflow-hidden rounded-full">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                d4lRatio >= 80
                  ? "bg-status-danger"
                  : d4lRatio >= 50
                    ? "bg-accent-orange"
                    : "bg-accent-indigo",
              )}
              style={{ width: `${d4lRatio}%` }}
            />
          </div>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4">
          <p className="typo-caption text-text-secondary">캐시 절감률</p>
          <p className="typo-heading-lg text-text-primary mt-1 tabular-nums">
            {metrics.summary.cacheHitRate}%
          </p>
          <p className="typo-caption text-text-tertiary mt-1 tabular-nums">
            오늘 캐시 히트{" "}
            {numberFormatter.format(metrics.summary.todayCacheHits)}건
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4">
          <p className="typo-caption text-text-secondary">외부 API 오류율</p>
          <p
            className={cn(
              "typo-heading-lg mt-1 tabular-nums",
              metrics.summary.totalErrors > 0
                ? "text-status-danger"
                : "text-text-primary",
            )}
          >
            {metrics.summary.errorRate}%
          </p>
          <p className="typo-caption text-text-tertiary mt-1 tabular-nums">
            누적 오류 {numberFormatter.format(metrics.summary.totalErrors)}건 /
            전체 {numberFormatter.format(metrics.summary.totalExternal)}건
          </p>
        </article>
      </div>

      {/* 최근 30분 분당 호출량 차트 */}
      <div className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="typo-label-md text-text-primary font-semibold">
            최근 30분 분당 호출 추이
          </h3>
          <div className="typo-caption text-text-secondary flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-accent-indigo inline-block size-2.5 rounded-xs" />
              외부 API 호출
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="bg-accent-green inline-block size-2.5 rounded-xs" />
              캐시 히트
            </span>
          </div>
        </div>

        <div
          role="img"
          aria-label="최근 30분 분당 API 호출 추이 차트"
          className="flex h-28 items-end gap-1 pt-2"
        >
          {metrics.timeline.map((point) => {
            const total = point.externalCalls + point.cacheHits;
            const externalHeight =
              total > 0
                ? Math.round((point.externalCalls / maxBucketTotal) * 100)
                : 0;
            const cacheHeight =
              total > 0
                ? Math.round((point.cacheHits / maxBucketTotal) * 100)
                : 0;

            return (
              <div
                key={point.minuteKey}
                title={`${point.label} (KST) — 외부 ${point.externalCalls}건 · 캐시 ${point.cacheHits}건 · 오류 ${point.errors}건`}
                className="bg-bg-surface-hover/50 flex h-full flex-1 flex-col justify-end overflow-hidden rounded-t-xs"
              >
                {cacheHeight > 0 ? (
                  <div
                    className="bg-accent-green/75 w-full transition-all"
                    style={{ height: `${cacheHeight}%` }}
                  />
                ) : null}
                {externalHeight > 0 ? (
                  <div
                    className={cn(
                      "w-full transition-all",
                      point.errors > 0
                        ? "bg-status-danger"
                        : "bg-accent-indigo",
                    )}
                    style={{ height: `${externalHeight}%` }}
                  />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="typo-caption text-text-tertiary mt-1.5 flex justify-between tabular-nums">
          <span>{metrics.timeline[0]?.label ?? ""}</span>
          <span>
            {metrics.timeline[Math.floor(metrics.timeline.length / 2)]?.label ??
              ""}
          </span>
          <span>
            {metrics.timeline[metrics.timeline.length - 1]?.label ?? ""} (KST)
          </span>
        </div>
      </div>

      {/* 외부 API 프로바이더·엔드포인트별 상세 테이블 */}
      <div className="border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-xl border">
        <div className="border-divider border-b px-4 py-3 sm:px-5">
          <h3 className="typo-label-md text-text-primary font-semibold">
            외부 API 엔드포인트별 호출량
          </h3>
        </div>

        {metrics.endpoints.length === 0 ? (
          <p className="typo-body-sm text-text-secondary px-4 py-8 text-center">
            서버 시작 이후 기록된 외부 API 호출이 아직 없습니다.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-divider bg-bg-surface-hover border-b">
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    공급자 / 엔드포인트
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    5분
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    오늘
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    누적
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    캐시 히트
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    오류
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    평균 지연
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    마지막 호출
                  </th>
                </tr>
              </thead>
              <tbody className="divide-divider divide-y">
                {metrics.endpoints.map((ep) => (
                  <tr
                    key={`${ep.provider}:${ep.endpoint}`}
                    className="hover:bg-bg-surface-hover transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[11px]">
                          {ep.providerLabel}
                        </Badge>
                        <code className="typo-caption text-text-primary font-mono">
                          {ep.endpoint}
                        </code>
                      </div>
                    </td>
                    <td className="typo-body-sm text-text-primary px-4 py-2.5 text-right tabular-nums">
                      {numberFormatter.format(ep.last5m)}
                    </td>
                    <td className="typo-body-sm text-text-primary px-4 py-2.5 text-right font-medium tabular-nums">
                      {numberFormatter.format(ep.today)}
                    </td>
                    <td className="typo-body-sm text-text-secondary px-4 py-2.5 text-right tabular-nums">
                      {numberFormatter.format(ep.total)}
                    </td>
                    <td className="typo-body-sm text-accent-green px-4 py-2.5 text-right tabular-nums">
                      {numberFormatter.format(ep.cacheHits)}
                    </td>
                    <td
                      className={cn(
                        "typo-body-sm px-4 py-2.5 text-right tabular-nums",
                        ep.errors > 0
                          ? "text-status-danger font-medium"
                          : "text-text-tertiary",
                      )}
                    >
                      {numberFormatter.format(ep.errors)}
                    </td>
                    <td className="typo-body-sm text-text-secondary px-4 py-2.5 text-right tabular-nums">
                      {ep.avgLatencyMs > 0
                        ? `${numberFormatter.format(ep.avgLatencyMs)}ms`
                        : "-"}
                    </td>
                    <td className="typo-caption text-text-tertiary px-4 py-2.5 text-right tabular-nums">
                      {formatTimeKst(ep.lastCalledAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 내부 백엔드 라우트별 호출량 */}
      {metrics.routes.length > 0 ? (
        <div className="border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-xl border">
          <div className="border-divider border-b px-4 py-3 sm:px-5">
            <h3 className="typo-label-md text-text-primary font-semibold">
              백엔드 라우트별 요청 현황
            </h3>
          </div>
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left">
              <thead>
                <tr className="border-divider bg-bg-surface-hover border-b">
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    라우트
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    5분
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    오늘
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    2xx / 4xx / 5xx
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5 text-right">
                    평균 지연
                  </th>
                </tr>
              </thead>
              <tbody className="divide-divider divide-y">
                {metrics.routes.map((route) => (
                  <tr
                    key={`${route.method}:${route.path}`}
                    className="hover:bg-bg-surface-hover transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <span className="typo-caption text-accent-indigo mr-2 font-mono font-semibold">
                        {route.method}
                      </span>
                      <code className="typo-caption text-text-primary font-mono">
                        {route.path}
                      </code>
                    </td>
                    <td className="typo-body-sm text-text-primary px-4 py-2.5 text-right tabular-nums">
                      {numberFormatter.format(route.last5m)}
                    </td>
                    <td className="typo-body-sm text-text-primary px-4 py-2.5 text-right font-medium tabular-nums">
                      {numberFormatter.format(route.today)}
                    </td>
                    <td className="typo-caption text-text-secondary px-4 py-2.5 text-right tabular-nums">
                      {route.status2xx} /{" "}
                      <span
                        className={
                          route.status4xx > 0 ? "text-accent-orange" : undefined
                        }
                      >
                        {route.status4xx}
                      </span>{" "}
                      /{" "}
                      <span
                        className={
                          route.status5xx > 0
                            ? "text-status-danger font-medium"
                            : undefined
                        }
                      >
                        {route.status5xx}
                      </span>
                    </td>
                    <td className="typo-body-sm text-text-secondary px-4 py-2.5 text-right tabular-nums">
                      {numberFormatter.format(route.avgLatencyMs)}ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <p className="typo-caption text-text-tertiary">
        인메모리 집계 기준입니다. Render 서버 재시작·슬립 시 누적 카운터가
        초기화됩니다.
      </p>
    </section>
  );
}
