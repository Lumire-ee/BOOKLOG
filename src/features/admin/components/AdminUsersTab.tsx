import { useQuery } from "@tanstack/react-query";
import { RefreshCw, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchAdminUsers,
  isAdminForbiddenError,
} from "@/features/admin/api/adminApi";

const numberFormatter = new Intl.NumberFormat("ko-KR");
const dateTimeFormatter = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return dateTimeFormatter.format(date);
}

export default function AdminUsersTab() {
  const usersQuery = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => fetchAdminUsers(50),
    retry: (failureCount, error) =>
      !isAdminForbiddenError(error) && failureCount < 1,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="typo-heading-sm text-text-primary">사용자 목록</h2>
          <p className="typo-caption text-text-secondary">
            최근 가입 사용자(최대 50명)의 계정 및 서재 등록 현황입니다.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void usersQuery.refetch()}
          disabled={usersQuery.isFetching}
        >
          <RefreshCw
            className={
              usersQuery.isFetching ? "size-3.5 animate-spin" : "size-3.5"
            }
          />
          새로고침
        </Button>
      </div>

      <div className="border-border-default bg-bg-elevated flex items-start gap-2.5 rounded-xl border px-4 py-3">
        <ShieldCheck className="text-text-secondary mt-0.5 size-4 shrink-0" />
        <p className="typo-caption text-text-secondary">
          프라이버시 보호를 위해 사용자의 개인 독서 메모(
          <code className="text-text-primary">notes_md</code>) 등 사적인 독서
          내용은 조회하지 않으며, 계정 메타 정보와 등록 도서 수만 표시합니다.
        </p>
      </div>

      {usersQuery.isLoading ? (
        <div className="border-border-skeleton bg-bg-surface h-64 animate-pulse rounded-xl border p-4" />
      ) : usersQuery.isError || !usersQuery.data ? (
        <section className="border-border-default bg-bg-surface rounded-xl border p-6 text-center">
          <p className="typo-body-md text-text-primary">
            사용자 목록을 불러오지 못했습니다.
          </p>
          <p className="typo-caption text-text-secondary mt-1">
            {usersQuery.error instanceof Error
              ? usersQuery.error.message
              : "잠시 후 다시 시도해 주세요."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => void usersQuery.refetch()}
          >
            <RefreshCw className="size-3.5" />
            다시 시도
          </Button>
        </section>
      ) : usersQuery.data.items.length === 0 ? (
        <section className="border-border-default bg-bg-surface rounded-xl border p-8 text-center">
          <p className="typo-body-md text-text-primary">
            등록된 사용자가 없습니다.
          </p>
        </section>
      ) : (
        <section className="border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-xl border">
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-divider bg-bg-elevated border-b">
                  <th className="typo-label-sm text-text-secondary px-4 py-3">
                    사용자
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-3">
                    권한
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-3 text-right">
                    등록 도서
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-3">
                    가입일
                  </th>
                  <th className="typo-label-sm text-text-secondary px-4 py-3">
                    최근 로그인
                  </th>
                </tr>
              </thead>
              <tbody className="divide-divider divide-y">
                {usersQuery.data.items.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-bg-surface-hover/50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="typo-label-md text-text-primary">
                        {user.nickname || "닉네임 미설정"}
                      </p>
                      <p className="typo-caption text-text-secondary break-all">
                        {user.email || user.id}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {user.isAdmin ? (
                        <Badge variant="reading">관리자</Badge>
                      ) : (
                        <Badge variant="secondary">일반</Badge>
                      )}
                    </td>
                    <td className="typo-label-sm text-text-primary px-4 py-3 text-right whitespace-nowrap">
                      {numberFormatter.format(user.bookCount)}권
                    </td>
                    <td className="typo-caption text-text-secondary px-4 py-3 whitespace-nowrap">
                      {formatDateTime(user.createdAt)}
                    </td>
                    <td className="typo-caption text-text-secondary px-4 py-3 whitespace-nowrap">
                      {formatDateTime(user.lastSignInAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
