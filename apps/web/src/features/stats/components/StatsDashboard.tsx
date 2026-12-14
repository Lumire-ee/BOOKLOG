import { AlertCircle, Lock } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import SegmentedTabs from "@/components/SegmentedTabs";
import StateFallback from "@/components/StateFallback";
import { Button } from "@/components/ui/button";
import {
  computeMonthlyCountAxisMax,
  computeRatingCountAxisMax,
} from "@/features/stats/lib/stats";
import type { ReadingStats } from "@/features/stats/lib/types";
import GenreDistributionSection from "@/features/stats/components/GenreDistributionSection";
import MonthlyCompletedSection from "@/features/stats/components/MonthlyCompletedSection";
import RatingDistributionSection from "@/features/stats/components/RatingDistributionSection";
import ReadingPassportSection from "@/features/stats/components/ReadingPassportSection";
import StatsDashboardSkeleton from "@/features/stats/components/StatsDashboardSkeleton";
import SummaryCardsSection from "@/features/stats/components/SummaryCardsSection";
import type { UserBookWithInfo } from "@/shared/types/db";

type StatsTab = "passport" | "charts";

const STATS_TABS = [
  { id: "passport", label: "독서 여권" },
  { id: "charts", label: "상세 통계" },
] as const;

type StatsDashboardProps = {
  stats: ReadingStats;
  userBooks: UserBookWithInfo[];
  hasBooks: boolean;
  loading: boolean;
  isError: boolean;
  onRetry: () => void;
  isGuest?: boolean;
  userId?: string | null;
  userCreatedAt?: string;
  displayNickname?: string;
  isNicknameLoading?: boolean;
};

export default function StatsDashboard({
  stats,
  userBooks,
  hasBooks,
  loading,
  isError,
  onRetry,
  isGuest = false,
  userId = null,
  userCreatedAt,
  displayNickname = "사용자",
  isNicknameLoading = false,
}: StatsDashboardProps) {
  const [searchParams, setSearchParams] = useSearchParams();

  const activeTab: StatsTab =
    searchParams.get("tab") === "charts" ? "charts" : "passport";
  const initialStampId = searchParams.get("stamp");

  const handleSelectTab = (nextTab: StatsTab) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === "charts") {
      nextParams.set("tab", "charts");
    } else {
      nextParams.delete("tab");
    }
    setSearchParams(nextParams, { replace: true });
  };

  if (loading) {
    return <StatsDashboardSkeleton />;
  }

  if (isError) {
    return (
      <StateFallback
        variant="card"
        tone="danger"
        role="alert"
        icon={AlertCircle}
        title="독서 통계를 불러오지 못했습니다."
        action={
          <Button type="button" variant="outline" onClick={onRetry}>
            다시 시도
          </Button>
        }
      />
    );
  }

  const ratingCountAxisMax = computeRatingCountAxisMax(
    stats.ratingDistribution,
  );
  const monthlyCountAxisMax = computeMonthlyCountAxisMax(
    stats.monthlyCompleted,
  );

  const chartsContent = (
    <div className="space-y-8">
      <GenreDistributionSection userBooks={userBooks} />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RatingDistributionSection
          ratingDistribution={stats.ratingDistribution}
          hasBooks={hasBooks}
          countAxisMax={ratingCountAxisMax}
        />
        <MonthlyCompletedSection
          monthlyCompleted={stats.monthlyCompleted}
          countAxisMax={monthlyCountAxisMax}
        />
      </section>
    </div>
  );

  return (
    <div className="space-y-6">
      <h1 className="sr-only">독서 통계</h1>
      <SegmentedTabs
        options={STATS_TABS}
        value={activeTab}
        onChange={handleSelectTab}
        ariaLabel="통계 보기 전환"
      />

      {activeTab === "passport" ? (
        <ReadingPassportSection
          userBooks={userBooks}
          userId={userId}
          userCreatedAt={userCreatedAt}
          displayNickname={displayNickname}
          isNicknameLoading={isNicknameLoading}
          isGuest={isGuest}
          initialStampId={initialStampId}
        />
      ) : (
        <div className="space-y-8">
          <SummaryCardsSection summary={stats.summary} />

          {isGuest ? (
            <div
              aria-label="상세 독서 분석 잠금 안내"
              className="relative overflow-hidden rounded-xl"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none opacity-55 blur-[6px] select-none"
              >
                {chartsContent}
              </div>

              <div className="bg-bg-base/40 absolute inset-0 flex items-center justify-center p-4">
                <div className="border-border-default bg-bg-surface/95 elevation-float flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border p-6 text-center backdrop-blur-sm">
                  <span
                    aria-hidden="true"
                    className="bg-accent-indigo/12 text-accent-indigo inline-flex size-11 items-center justify-center rounded-full"
                  >
                    <Lock className="size-5" />
                  </span>

                  <div className="space-y-1.5">
                    <h2 className="typo-heading-sm text-text-primary">
                      상세 독서 분석은 로그인 후 볼 수 있어요
                    </h2>
                    <p className="typo-body-sm text-text-secondary break-keep">
                      장르 분포·평점·월별 완독 추이를 확인하고, 체험 기록도
                      계정에 영구 보관해보세요.
                    </p>
                  </div>

                  <div className="mt-1 flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
                    <Button asChild variant="default" size="sm">
                      <Link to="/login">로그인하고 전체 통계 보기</Link>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/signup">회원가입</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            chartsContent
          )}
        </div>
      )}
    </div>
  );
}
