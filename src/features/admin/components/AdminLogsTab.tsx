import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchAdminLogs,
  isAdminForbiddenError,
} from "@/features/admin/api/adminApi";

const dateTimeFormatter = new Intl.DateTimeFormat("ko-KR", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return dateTimeFormatter.format(date);
}

function getStatusBadgeVariant(
  status: number,
): "destructive" | "quit" | "secondary" {
  if (status >= 500) return "destructive";
  if (status >= 400) return "quit";
  return "secondary";
}

export default function AdminLogsTab() {
  const logsQuery = useQuery({
    queryKey: ["admin", "logs"],
    queryFn: fetchAdminLogs,
    retry: (failureCount, error) =>
      !isAdminForbiddenError(error) && failureCount < 1,
  });

  if (logsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <div className="border-border-skeleton bg-bg-surface h-48 animate-pulse rounded-xl border p-4" />
        <div className="border-border-skeleton bg-bg-surface h-48 animate-pulse rounded-xl border p-4" />
      </div>
    );
  }

  if (logsQuery.isError || !logsQuery.data) {
    return (
      <section className="border-border-default bg-bg-surface rounded-xl border p-6 text-center">
        <p className="typo-body-md text-text-primary">
          로그 데이터를 불러오지 못했습니다.
        </p>
        <p className="typo-caption text-text-secondary mt-1">
          {logsQuery.error instanceof Error
            ? logsQuery.error.message
            : "잠시 후 다시 시도해 주세요."}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => void logsQuery.refetch()}
        >
          <RefreshCw className="size-3.5" />
          다시 시도
        </Button>
      </section>
    );
  }

  const { errors, audits } = logsQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="typo-heading-sm text-text-primary">
            장애 및 관리자 감사 로그
          </h2>
          <p className="typo-caption text-text-secondary">
            최근 서버 오류 내역과 관리자 작업 이력을 확인합니다.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void logsQuery.refetch()}
          disabled={logsQuery.isFetching}
        >
          <RefreshCw
            className={
              logsQuery.isFetching ? "size-3.5 animate-spin" : "size-3.5"
            }
          />
          새로고침
        </Button>
      </div>

      <section className="border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-xl border">
        <div className="border-divider flex items-center justify-between gap-2 border-b px-4 py-3">
          <h3 className="typo-label-md text-text-primary">최근 API 오류</h3>
          <Badge variant={errors.length > 0 ? "quit" : "completed"}>
            {errors.length}건
          </Badge>
        </div>

        {errors.length === 0 ? (
          <p className="typo-body-sm text-text-secondary px-4 py-8 text-center">
            기록된 최근 오류가 없습니다.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-divider bg-bg-elevated border-b">
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    시각
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    상태
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    요청
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    코드 / 메시지
                  </th>
                </tr>
              </thead>
              <tbody className="divide-divider divide-y">
                {errors.map((err) => (
                  <tr
                    key={err.id}
                    className="hover:bg-bg-surface-hover/50 transition-colors"
                  >
                    <td className="typo-caption text-text-secondary px-4 py-2.5 whitespace-nowrap">
                      {formatTimestamp(err.timestamp)}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge variant={getStatusBadgeVariant(err.status)}>
                        {err.status}
                      </Badge>
                    </td>
                    <td className="typo-caption text-text-primary px-4 py-2.5 whitespace-nowrap">
                      <span className="font-semibold">{err.method}</span>{" "}
                      <span className="text-text-secondary">{err.path}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      {err.code && (
                        <span className="typo-caption text-text-tertiary mr-1.5 font-mono">
                          [{err.code}]
                        </span>
                      )}
                      <span className="typo-caption text-text-primary break-words">
                        {err.message}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-xl border">
        <div className="border-divider flex items-center justify-between gap-2 border-b px-4 py-3">
          <h3 className="typo-label-md text-text-primary">관리자 감사 로그</h3>
          <Badge variant="secondary">{audits.length}건</Badge>
        </div>

        {audits.length === 0 ? (
          <p className="typo-body-sm text-text-secondary px-4 py-8 text-center">
            기록된 관리자 작업 이력이 없습니다.
          </p>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-divider bg-bg-elevated border-b">
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    시각
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    수행자
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    작업
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-2.5">
                    대상 / 상세
                  </th>
                </tr>
              </thead>
              <tbody className="divide-divider divide-y">
                {audits.map((audit) => (
                  <tr
                    key={audit.id}
                    className="hover:bg-bg-surface-hover/50 transition-colors"
                  >
                    <td className="typo-caption text-text-secondary px-4 py-2.5 whitespace-nowrap">
                      {formatTimestamp(audit.timestamp)}
                    </td>
                    <td className="typo-caption text-text-primary px-4 py-2.5 whitespace-nowrap">
                      {audit.actorEmail || "-"}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Badge variant="outline">{audit.action}</Badge>
                    </td>
                    <td className="typo-caption text-text-secondary px-4 py-2.5 break-words">
                      {[audit.target, audit.detail].filter(Boolean).join(" · ") ||
                        "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
