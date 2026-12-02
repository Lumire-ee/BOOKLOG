import { RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdminOverviewResponse } from "@/features/admin/api/adminApi";

const numberFormatter = new Intl.NumberFormat("ko-KR");

type AdminOverviewTabProps = {
  data: AdminOverviewResponse | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  errorMessage?: string;
  onRefresh: () => void;
};

const STATUS_META = [
  {
    key: "to_read",
    label: "읽고 싶은 책",
    badgeVariant: "to_read",
    barClass: "bg-accent-indigo",
  },
  {
    key: "reading",
    label: "읽는 중",
    badgeVariant: "reading",
    barClass: "bg-accent-blue",
  },
  {
    key: "completed",
    label: "완독",
    badgeVariant: "completed",
    barClass: "bg-accent-green",
  },
  {
    key: "quit",
    label: "중단",
    badgeVariant: "quit",
    barClass: "bg-accent-orange",
  },
] as const;

export default function AdminOverviewTab({
  data,
  isLoading,
  isFetching,
  isError,
  errorMessage,
  onRefresh,
}: AdminOverviewTabProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

  if (isError || !data) {
    return (
      <section className="border-border-default bg-bg-surface rounded-xl border p-6 text-center">
        <p className="typo-body-md text-text-primary">
          개요 데이터를 불러오지 못했습니다.
        </p>
        {errorMessage && (
          <p className="typo-caption text-text-secondary mt-1">
            {errorMessage}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onRefresh}
        >
          <RefreshCw className="size-3.5" />
          다시 시도
        </Button>
      </section>
    );
  }

  const totalUserBooks = data.userBooks.total;
  const completedCount = data.userBooks.byStatus.completed;
  const completionRate =
    totalUserBooks > 0
      ? Math.round((completedCount / totalUserBooks) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="typo-heading-sm text-text-primary">서비스 핵심 지표</h2>
          <p className="typo-caption text-text-secondary">
            사용자 가입 현황과 전체 독서 기록 집계를 확인합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isFetching}
        >
          <RefreshCw className="size-3.5" />
          새로고침
        </Button>
      </div>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <p className="typo-label-sm text-text-secondary">전체 사용자</p>
          <p className="typo-heading-md text-text-primary mt-2 tabular-nums">
            {numberFormatter.format(data.users.total)}명
          </p>
          <p className="typo-caption text-text-secondary mt-1">
            최근 7일 +{numberFormatter.format(data.users.last7Days)} · 30일 +
            {numberFormatter.format(data.users.last30Days)}
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <p className="typo-label-sm text-text-secondary">등록 도서</p>
          <p className="typo-heading-md text-text-primary mt-2 tabular-nums">
            {numberFormatter.format(data.books.total)}권
          </p>
          <p className="typo-caption text-text-secondary mt-1">
            공유 도서 카탈로그 기준
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <p className="typo-label-sm text-text-secondary">전체 독서 기록</p>
          <p className="typo-heading-md text-text-primary mt-2 tabular-nums">
            {numberFormatter.format(totalUserBooks)}건
          </p>
          <p className="typo-caption text-text-secondary mt-1">
            사용자 서재 등록 합계
          </p>
        </article>

        <article className="border-border-default bg-bg-surface min-w-0 rounded-xl border p-4 sm:p-5">
          <p className="typo-label-sm text-text-secondary">완독 기록</p>
          <p className="typo-heading-md text-text-primary mt-2 tabular-nums">
            {numberFormatter.format(completedCount)}건
          </p>
          <p className="typo-caption text-text-secondary mt-1">
            전체 기록 대비 {completionRate}%
          </p>
        </article>
      </section>

      <section className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="typo-heading-sm text-text-primary">
            독서 상태별 분포
          </h3>
          <span className="typo-caption text-text-secondary">
            총 {numberFormatter.format(totalUserBooks)}건
          </span>
        </div>

        <div className="space-y-4">
          {STATUS_META.map((item) => {
            const count = data.userBooks.byStatus[item.key];
            const ratio =
              totalUserBooks > 0 ? Math.round((count / totalUserBooks) * 100) : 0;

            return (
              <div key={item.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={item.badgeVariant}>{item.label}</Badge>
                  </div>
                  <span className="typo-label-sm text-text-primary tabular-nums">
                    {numberFormatter.format(count)}건{" "}
                    <span className="text-text-secondary font-normal">
                      ({ratio}%)
                    </span>
                  </span>
                </div>
                <div className="bg-bg-surface-hover h-2 w-full overflow-hidden rounded-full">
                  <div
                    className={`h-full rounded-full transition-[width] duration-300 ${item.barClass}`}
                    style={{ width: `${ratio}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
