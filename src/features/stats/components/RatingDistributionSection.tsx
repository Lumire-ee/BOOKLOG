import { BarChart3 } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  statsChartAxisTickStyle,
  statsChartTooltipContentStyle,
  statsChartTooltipItemStyle,
  statsChartTooltipLabelStyle,
} from "@/features/stats/lib/chartStyles";
import type { RatingDistributionPoint } from "@/features/stats/lib/types";

type RatingDistributionSectionProps = {
  ratingDistribution: RatingDistributionPoint[];
  hasBooks: boolean;
  countAxisMax: number;
};

export default function RatingDistributionSection({
  ratingDistribution,
  hasBooks,
  countAxisMax,
}: RatingDistributionSectionProps) {
  const chartSummary = ratingDistribution
    .map((point) => `${point.label} ${point.count}권`)
    .join(", ");

  return (
    <article className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-6">
      <h2 className="typo-heading-sm text-text-primary">평점 분포</h2>
      {!hasBooks ? (
        <StateFallback
          variant="plain"
          icon={BarChart3}
          title="등록된 책이 없어 분포를 표시할 수 없습니다."
          className="h-72 py-0"
        />
      ) : (
        <>
          <p className="sr-only">평점 분포: {chartSummary}</p>
          <div className="mt-4 h-72 w-full min-w-0" aria-hidden="true">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              minHeight={288}
              initialDimension={{ width: 320, height: 288 }}
            >
              <BarChart
                data={ratingDistribution}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  tick={statsChartAxisTickStyle}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, countAxisMax]}
                  tick={statsChartAxisTickStyle}
                />
                <Tooltip
                  cursor={{
                    fill: "var(--color-bg-surface-hover)",
                    fillOpacity: 0.8,
                  }}
                  contentStyle={statsChartTooltipContentStyle}
                  labelStyle={statsChartTooltipLabelStyle}
                  itemStyle={statsChartTooltipItemStyle}
                />
                <Bar
                  dataKey="count"
                  name="권 수"
                  fill="var(--color-accent-indigo)"
                  radius={4}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </article>
  );
}
