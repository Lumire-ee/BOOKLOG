import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  fetchAdminOverview,
  isAdminForbiddenError,
} from "@/features/admin/api/adminApi";
import AdminBooksTab from "@/features/admin/components/AdminBooksTab";
import AdminLogsTab from "@/features/admin/components/AdminLogsTab";
import AdminOpsTab from "@/features/admin/components/AdminOpsTab";
import AdminOverviewTab from "@/features/admin/components/AdminOverviewTab";
import AdminUsersTab from "@/features/admin/components/AdminUsersTab";
import { Logout } from "@/features/auth/api/authApi";
import { useAuth } from "@/features/auth/hooks/useAuth";
import HomeHeader from "@/features/home/components/HomeHeader";
import HomeLayout from "@/layouts/HomeLayout";

type AdminTabId = "overview" | "ops" | "books" | "users" | "logs";

const ADMIN_TABS: ReadonlyArray<{
  id: AdminTabId;
  label: string;
}> = [
  { id: "overview", label: "개요" },
  { id: "ops", label: "API·캐시" },
  { id: "books", label: "도서 품질" },
  { id: "users", label: "사용자" },
  { id: "logs", label: "장애·감사 로그" },
];

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTabId>("overview");

  const overviewQuery = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: fetchAdminOverview,
    enabled: !authLoading && Boolean(user),
    retry: (failureCount, error) =>
      !isAdminForbiddenError(error) && failureCount < 1,
  });

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await Logout();
      navigate("/", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  if (authLoading) return null;

  const isForbidden = isAdminForbiddenError(overviewQuery.error);

  return (
    <HomeLayout
      header={
        <HomeHeader
          user={user}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />
      }
    >
      {isForbidden ? (
        <section className="border-border-default bg-bg-surface mx-auto max-w-md rounded-2xl border p-6 text-center sm:p-8">
          <div className="bg-bg-surface-hover text-text-primary mx-auto flex size-12 items-center justify-center rounded-full">
            <ShieldAlert className="size-6" />
          </div>
          <h1 className="typo-heading-md text-text-primary mt-4">
            관리자 권한이 필요합니다
          </h1>
          <p className="typo-body-sm text-text-secondary mt-2">
            이 페이지는 허용된 운영자 계정으로만 접근할 수 있습니다.
          </p>
          <div className="mt-6 flex justify-center">
            <Button
              type="button"
              variant="default"
              onClick={() => navigate("/home", { replace: true })}
            >
              <ArrowLeft className="size-4" />
              홈으로 돌아가기
            </Button>
          </div>
        </section>
      ) : (
        <div className="min-w-0 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="typo-heading-lg text-text-primary">
                  운영 대시보드
                </h1>
                <Badge variant="outline">Admin</Badge>
              </div>
              <p className="typo-body-sm text-text-secondary mt-1">
                서비스 지표, 외부 API·캐시 상태, 도서 품질 및 운영 로그를
                관리합니다.
              </p>
            </div>
          </header>

          <div className="border-border-default bg-bg-surface rounded-xl border p-1.5">
            <div
              role="tablist"
              aria-label="어드민 섹션"
              className="flex [scrollbar-width:none] items-center gap-1 overflow-x-auto [&::-webkit-scrollbar]:hidden"
            >
              {ADMIN_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`admin-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`admin-panel-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`typo-label-sm shrink-0 cursor-pointer rounded-lg px-3 py-2 whitespace-nowrap transition-colors ${
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            id={`admin-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`admin-tab-${activeTab}`}
            className="min-w-0"
          >
            {activeTab === "overview" && (
              <AdminOverviewTab
                data={overviewQuery.data}
                isLoading={overviewQuery.isLoading}
                isFetching={overviewQuery.isFetching}
                isError={overviewQuery.isError}
                errorMessage={
                  overviewQuery.error instanceof Error
                    ? overviewQuery.error.message
                    : undefined
                }
                onRefresh={() => void overviewQuery.refetch()}
              />
            )}
            {activeTab === "ops" && <AdminOpsTab />}
            {activeTab === "books" && <AdminBooksTab />}
            {activeTab === "users" && <AdminUsersTab />}
            {activeTab === "logs" && <AdminLogsTab />}
          </div>
        </div>
      )}
    </HomeLayout>
  );
}
