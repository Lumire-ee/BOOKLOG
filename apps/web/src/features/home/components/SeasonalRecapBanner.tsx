import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Flower2, Leaf, Snowflake, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActiveSeason } from "@/features/stats/lib/passport";
import {
  getActiveRecapBannerInfo,
  type SeasonRecapKey,
} from "@/features/stats/lib/seasonalRecap";
import {
  dismissRecapBanner,
  isRecapBannerDismissed,
} from "@/features/stats/lib/recapBannerStorage";
import type { UserBookWithInfo } from "@/shared/types/db";

type SeasonalRecapBannerProps = {
  userBooks: UserBookWithInfo[];
  className?: string;
};

function SeasonIcon({ season }: { season: ActiveSeason }) {
  switch (season) {
    case "spring":
      return <Flower2 className="size-3.5" />;
    case "summer":
      return <Sun className="size-3.5" />;
    case "autumn":
      return <Leaf className="size-3.5" />;
    case "winter":
      return <Snowflake className="size-3.5" />;
  }
}

export default function SeasonalRecapBanner({
  userBooks,
  className,
}: SeasonalRecapBannerProps) {
  const info = useMemo(() => getActiveRecapBannerInfo(userBooks), [userBooks]);
  const [dismissedKey, setDismissedKey] = useState<SeasonRecapKey | null>(null);

  if (
    !info ||
    dismissedKey === info.seasonKey ||
    isRecapBannerDismissed(info.seasonKey)
  ) {
    return null;
  }

  const handleDismiss = () => {
    dismissRecapBanner(info.seasonKey);
    setDismissedKey(info.seasonKey);
  };

  return (
    <section
      aria-label="계절 독서 리캡 안내"
      className={cn(
        "border-border-default bg-bg-surface flex flex-col gap-2.5 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
        <span
          aria-hidden="true"
          className="bg-accent-indigo/12 text-accent-indigo-text mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full sm:mt-0"
        >
          <SeasonIcon season={info.season} />
        </span>

        <div className="min-w-0 space-y-0.5">
          <p className="typo-label-sm text-text-primary font-semibold break-keep">
            {info.label} 독서 리캡이 도착했어요
          </p>
          <p className="typo-caption text-text-secondary flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span>
              <strong className="text-text-primary font-medium tabular-nums">
                {info.bookCount}권
              </strong>{" "}
              <span className="text-text-secondary">완독</span>
            </span>
            <span className="text-text-primary font-medium tabular-nums">
              {info.totalPages.toLocaleString()}p
            </span>
            {info.averageRating !== null ? (
              <span>
                <span className="text-text-secondary">평균</span>{" "}
                <strong className="text-text-primary font-medium tabular-nums">
                  ★{info.averageRating.toFixed(1)}
                </strong>
              </span>
            ) : null}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
        <Button asChild variant="outline" size="sm">
          <Link
            to={`/stats?tab=recap&season=${info.seasonKey}`}
            onClick={handleDismiss}
          >
            리캡 보기
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={handleDismiss}
          aria-label="계절 리캡 배너 닫기"
        >
          <X className="size-4" />
        </Button>
      </div>
    </section>
  );
}
