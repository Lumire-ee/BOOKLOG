import { BarChart3 } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import {
  Line,
  LineChart,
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
import type { MonthlyCompletedPoint } from "@/features/stats/lib/types";

type MonthlyCompletedSectionProps = {
  monthlyCompleted: MonthlyCompletedPoint[];
  countAxisMax: number;
};

export default function MonthlyCompletedSection({
  monthlyCompleted,
  countAxisMax,
}: MonthlyCompletedSectionProps) {
  const chartSummary = monthlyCompleted
    .map((point) => `${point.monthLabel} ${point.count}권`)
    .join(", ");

  return (
    <article className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-6">
      <h2 className="typo-heading-sm text-text-primary">월별 완독 권수</h2>
      {monthlyCompleted.length === 0 ? (
        <StateFallback
          variant="plain"
          icon={BarChart3}
          title="월별 완독 데이터가 없어 추이를 표시할 수 없습니다."
          className="h-72 py-0"
        />
      ) : (
        <>
          <p className="sr-only">월별 완독 권수 추이: {chartSummary}</p>
          <div className="mt-4 h-72 w-full min-w-0" aria-hidden="true">
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={0}
              minHeight={288}
              initialDimension={{ width: 320, height: 288 }}
            >
              <LineChart
                data={monthlyCompleted}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <XAxis
                  dataKey="monthLabel"
                  tickLine={false}
                  axisLine={false}
                  minTickGap={20}
                  tick={statsChartAxisTickStyle}
                />
                <YAxis
                  allowDecimals={false}
                  domain={[0, countAxisMax]}
                  tick={statsChartAxisTickStyle}
                />
                <Tooltip
                  cursor={{ stroke: "var(--color-border-default)" }}
                  contentStyle={statsChartTooltipContentStyle}
                  labelStyle={statsChartTooltipLabelStyle}
                  itemStyle={statsChartTooltipItemStyle}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="완독 권수"
                  stroke="var(--color-accent-blue)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  connectNulls
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </article>
  );
}
