import type { ReadingStatsSummary } from "@/features/stats/lib/types";

const numberFormatter = new Intl.NumberFormat("ko-KR");

type SummaryCardsSectionProps = {
  summary: ReadingStatsSummary;
};

type SummaryCardProps = {
  title: string;
  value: string;
  unit?: string;
};

function SummaryCard({ title, value, unit }: SummaryCardProps) {
  const fullLabel = unit ? `${value}${unit}` : value;

  return (
    <article className="@container border-border-default bg-bg-surface min-w-0 overflow-hidden rounded-xl border p-4 sm:p-5">
      <p className="typo-body-sm text-text-secondary truncate">{title}</p>
      <p
        title={fullLabel}
        className="mt-2 flex min-w-0 items-baseline gap-0.5 overflow-hidden"
      >
        <span className="typo-stat text-text-primary truncate">{value}</span>
        {unit ? (
          <span className="text-text-secondary shrink-0 text-sm font-normal sm:text-base">
            {unit}
          </span>
        ) : null}
      </p>
    </article>
  );
}

function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

function formatAverageValue(value: number | null): string {
  if (value === null) return "-";
  return value.toFixed(1);
}

export default function SummaryCardsSection({
  summary,
}: SummaryCardsSectionProps) {
  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <SummaryCard
        title="총 읽은 페이지 수"
        value={formatNumber(summary.totalReadPages)}
        unit="p"
      />
      <SummaryCard
        title="총 완독 책 수"
        value={formatNumber(summary.completedCount)}
        unit="권"
      />
      <SummaryCard
        title="평균 평점"
        value={formatAverageValue(summary.averageRating)}
        unit={summary.averageRating !== null ? " / 5" : undefined}
      />
      <SummaryCard
        title="평균 완독 기간"
        value={formatAverageValue(summary.averageCompletionDays)}
        unit={summary.averageCompletionDays !== null ? "일" : undefined}
      />
    </section>
  );
}
