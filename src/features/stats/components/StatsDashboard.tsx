import { AlertCircle } from "lucide-react";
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
import StatsDashboardSkeleton from "@/features/stats/components/StatsDashboardSkeleton";
import SummaryCardsSection from "@/features/stats/components/SummaryCardsSection";
import type { UserBookWithInfo } from "@/shared/types/db";

type StatsDashboardProps = {
  stats: ReadingStats;
  userBooks: UserBookWithInfo[];
  hasBooks: boolean;
  loading: boolean;
  isError: boolean;
  onRetry: () => void;
};

export default function StatsDashboard({
  stats,
  userBooks,
  hasBooks,
  loading,
  isError,
  onRetry,
}: StatsDashboardProps) {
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

  return (
    <div className="space-y-8">
      <SummaryCardsSection summary={stats.summary} />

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
}
