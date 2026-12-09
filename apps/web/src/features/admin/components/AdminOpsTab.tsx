import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";

import StateFallback from "@/components/StateFallback";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import AdminApiMetricsSection from "@/features/admin/components/AdminApiMetricsSection";
import {
  fetchAdminHealth,
  flushAdminCache,
  isAdminForbiddenError,
  type CacheFlushTarget,
  type Data4LibraryStatus,
} from "@/features/admin/api/adminApi";

const numberFormatter = new Intl.NumberFormat("ko-KR");

function formatUptime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const days = Math.floor(safeSeconds / 86_400);
  const hours = Math.floor((safeSeconds % 86_400) / 3_600);
  const minutes = Math.floor((safeSeconds % 3_600) / 60);
  const secs = safeSeconds % 60;

  if (days > 0) return `${days}일 ${hours}시간 ${minutes}분`;
  if (hours > 0) return `${hours}시간 ${minutes}분`;
  if (minutes > 0) return `${minutes}분 ${secs}초`;
  return `${secs}초`;
}

function getData4LibraryBadge(status: Data4LibraryStatus): {
  label: string;
  variant: "completed" | "quit" | "destructive" | "secondary";
} {
  switch (status) {
    case "live":
      return { label: "정상 연동", variant: "completed" };
    case "pending_approval":
      return { label: "승인 대기", variant: "quit" };
    case "error":
      return { label: "오류", variant: "destructive" };
    case "not_configured":
    default:
      return { label: "미설정", variant: "secondary" };
  }
}

export default function AdminOpsTab() {
  const queryClient = useQueryClient();

  const healthQuery = useQuery({
    queryKey: ["admin", "health"],
    queryFn: fetchAdminHealth,
    retry: (failureCount, error) =>
      !isAdminForbiddenError(error) && failureCount < 1,
  });

  const flushMutation = useMutation({
    mutationFn: (target: CacheFlushTarget) => flushAdminCache(target),
    onSuccess: (_res, target) => {
      const labelMap: Record<CacheFlushTarget, string> = {
        all: "전체 캐시",
        search: "검색 캐시",
        discover: "둘러보기 캐시",
        nearby: "주변 도서관 캐시",
      };
      toast.success(`${labelMap[target]}를 비웠습니다.`);
      void queryClient.invalidateQueries({ queryKey: ["admin", "health"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "logs"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof Error ? error.message : "캐시 비우기에 실패했습니다.",
      );
    },
  });

  if (healthQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="border-border-skeleton bg-bg-surface h-28 animate-pulse rounded-xl border p-4"
            />
          ))}
        </div>
        <div className="border-border-skeleton bg-bg-surface h-52 animate-pulse rounded-xl border p-5" />
      </div>
    );
  }

  if (healthQuery.isError || !healthQuery.data) {
    return (
      <StateFallback
        variant="card"
        tone="danger"
        role="alert"
        icon={AlertCircle}
        title="시스템 상태를 불러오지 못했습니다."
        description={
          healthQuery.error instanceof Error
            ? healthQuery.error.message
            : "잠시 후 다시 시도해 주세요."
        }
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void healthQuery.refetch()}
          >
            <RefreshCw className="size-3.5" />
            다시 시도
          </Button>
        }
      />
    );
  }

  const health = healthQuery.data;
  const d4lBadge = getData4LibraryBadge(health.data4library.status);
  const flushingTarget = flushMutation.isPending
    ? flushMutation.variables
    : null;

  return (
    <div className="space-y-6">
      <AdminApiMetricsSection />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="typo-heading-sm text-text-primary">
            외부 API 및 서버 상태
          </h2>
          <p className="typo-caption text-text-secondary">
            연동 서비스 헬스 체크와 런타임 지표를 확인합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void healthQuery.refetch()}
          disabled={healthQuery.isFetching}
        >
          <RefreshCw className={"size-3.5"} />
          새로고침
        </Button>
      </div>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="typo-label-md text-text-primary">Supabase DB</p>
            <Badge variant={health.supabase.ok ? "completed" : "destructive"}>
              {health.supabase.ok ? "정상" : "연결 오류"}
            </Badge>
          </div>
          <p className="typo-caption text-text-secondary mt-2">
            응답 지연:{" "}
            <span className="text-text-primary font-medium">
              {numberFormatter.format(health.supabase.latencyMs)}ms
            </span>
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="typo-label-md text-text-primary">Kakao Books API</p>
            <Badge
              variant={health.kakao.configured ? "completed" : "secondary"}
            >
              {health.kakao.configured ? "설정됨" : "미설정"}
            </Badge>
          </div>
          <p className="typo-caption text-text-secondary mt-2">
            도서 검색 기본 공급자 키 구성 상태
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="typo-label-md text-text-primary">
              도서관 정보나루 (Data4Library)
            </p>
            <Badge variant={d4lBadge.variant}>{d4lBadge.label}</Badge>
          </div>
          <p className="typo-caption text-text-secondary mt-2 break-words">
            {health.data4library.detail ??
              (health.data4library.configured
                ? "API 키가 구성되어 있습니다."
                : "API 키가 설정되지 않았습니다.")}
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="typo-label-md text-text-primary">서버 런타임</p>
            <Badge variant="outline">Node.js</Badge>
          </div>
          <p className="typo-caption text-text-secondary mt-2">
            가동 시간:{" "}
            <span className="text-text-primary font-medium">
              {formatUptime(health.runtime.uptimeSeconds)}
            </span>{" "}
            · 메모리:{" "}
            <span className="text-text-primary font-medium">
              {numberFormatter.format(health.runtime.memoryMb)} MB
            </span>
          </p>
        </article>
      </section>

      <section className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="typo-heading-sm text-text-primary">
              인메모리 캐시 관리
            </h3>
            <p className="typo-caption text-text-secondary">
              외부 API 응답 캐시 점유량을 확인하고 필요 시 즉시 비울 수
              있습니다.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={flushMutation.isPending}
            onClick={() => flushMutation.mutate("all")}
          >
            <Trash2 className="size-3.5" />
            {flushingTarget === "all" ? "비우는 중..." : "전체 캐시 비우기"}
          </Button>
        </div>

        <div className="divide-divider divide-y">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="typo-label-md text-text-primary">도서 검색 캐시</p>
              <p className="typo-caption text-text-secondary">
                {numberFormatter.format(health.caches.search.size)} /{" "}
                {numberFormatter.format(health.caches.search.maxSize)} 항목
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={flushMutation.isPending}
              onClick={() => flushMutation.mutate("search")}
            >
              {flushingTarget === "search" ? "비우는 중..." : "비우기"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="typo-label-md text-text-primary">둘러보기 캐시</p>
              <p className="typo-caption text-text-secondary">
                목록{" "}
                {numberFormatter.format(health.caches.discover.discoverSize)}건
                · 장르{" "}
                {numberFormatter.format(health.caches.discover.genreSize)}건
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={flushMutation.isPending}
              onClick={() => flushMutation.mutate("discover")}
            >
              {flushingTarget === "discover" ? "비우는 중..." : "비우기"}
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="typo-label-md text-text-primary">
                주변 도서관 캐시
              </p>
              <p className="typo-caption text-text-secondary">
                {numberFormatter.format(health.caches.nearby.size)} /{" "}
                {numberFormatter.format(health.caches.nearby.maxSize)} 항목
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={flushMutation.isPending}
              onClick={() => flushMutation.mutate("nearby")}
            >
              {flushingTarget === "nearby" ? "비우는 중..." : "비우기"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
