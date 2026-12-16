import { useMemo, useState } from "react";
import { BookOpen, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useBookDetailNavigation } from "@/features/books/detail/hooks/useBookDetailNavigation";
import SeasonalRecapDetailSheet from "@/features/stats/components/SeasonalRecapDetailSheet";
import SeasonalRecapShelf, {
  BookCoverArtwork,
} from "@/features/stats/components/SeasonalRecapShelf";
import {
  PASSPORT_SEASONS,
  type ActiveSeason,
} from "@/features/stats/lib/passport";
import {
  computeSeasonalRecapData,
  parseSeasonRecapKey,
  type SeasonRecapKey,
  type SeasonalRecapBook,
} from "@/features/stats/lib/seasonalRecap";
import { cn } from "@/lib/utils";
import type { UserBookWithInfo } from "@/shared/types/db";

const SEASON_ORDER: readonly ActiveSeason[] = [
  "spring",
  "summer",
  "autumn",
  "winter",
];

const SEASON_INDEX: Record<ActiveSeason, number> = {
  spring: 0,
  summer: 1,
  autumn: 2,
  winter: 3,
};

function toSeasonOrdinal(year: number, season: ActiveSeason): number {
  return year * 4 + SEASON_INDEX[season];
}

function fromSeasonOrdinal(ordinal: number): {
  year: number;
  season: ActiveSeason;
  key: SeasonRecapKey;
} {
  const year = Math.floor(ordinal / 4);
  const season = SEASON_ORDER[((ordinal % 4) + 4) % 4];
  return { year, season, key: `${year}-${season}` };
}

type SeasonalRecapSectionProps = {
  userBooks: UserBookWithInfo[];
  selectedSeasonKey?: SeasonRecapKey | null;
  onSelectSeasonKey?: (key: SeasonRecapKey) => void;
};

function formatStars(rating: number | null): string {
  if (!rating || rating < 1) return "별점 없음";
  const rounded = Math.min(5, Math.max(1, Math.round(rating)));
  return "★".repeat(rounded) + "☆".repeat(5 - rounded);
}

export default function SeasonalRecapSection({
  userBooks,
  selectedSeasonKey = null,
  onSelectSeasonKey,
}: SeasonalRecapSectionProps) {
  const recapData = useMemo(
    () => computeSeasonalRecapData(userBooks),
    [userBooks],
  );
  const { openBook } = useBookDetailNavigation();

  const [internalSeasonKey, setInternalSeasonKey] = useState<SeasonRecapKey>(
    selectedSeasonKey ?? recapData.defaultSeasonKey,
  );
  const [selectedBook, setSelectedBook] = useState<SeasonalRecapBook | null>(
    null,
  );
  const [seasonPickerOpen, setSeasonPickerOpen] = useState(false);

  const activeSeasonKey = selectedSeasonKey ?? internalSeasonKey;
  const parsedActive = parseSeasonRecapKey(activeSeasonKey) ??
    parseSeasonRecapKey(recapData.defaultSeasonKey) ?? {
      year: new Date().getFullYear(),
      season: "spring" as ActiveSeason,
    };

  const activeYear = parsedActive.year;
  const activeBucket = recapData.getBucket(activeYear, parsedActive.season);
  const seasonMeta = PASSPORT_SEASONS[activeBucket.season];

  const {
    seasonTimeline,
    seasonTimelineSet,
    hasCompletedBooks,
    minTimelineOrdinal,
    maxTimelineOrdinal,
  } = useMemo(() => {
    const nonEmptyBuckets = Object.values(recapData.bucketsByKey).filter(
      (bucket) => bucket.books.length > 0,
    );

    if (nonEmptyBuckets.length === 0) {
      const parsedCurrent = parseSeasonRecapKey(recapData.currentSeasonKey);
      const fallbackOrdinal = parsedCurrent
        ? toSeasonOrdinal(parsedCurrent.year, parsedCurrent.season)
        : toSeasonOrdinal(new Date().getFullYear(), "spring");
      const timeline: SeasonRecapKey[] = [recapData.currentSeasonKey];
      return {
        seasonTimeline: timeline,
        seasonTimelineSet: new Set<SeasonRecapKey>(timeline),
        hasCompletedBooks: false,
        minTimelineOrdinal: fallbackOrdinal,
        maxTimelineOrdinal: fallbackOrdinal,
      };
    }

    let minOrd = Number.POSITIVE_INFINITY;
    let maxOrd = Number.NEGATIVE_INFINITY;
    for (const bucket of nonEmptyBuckets) {
      const ord = toSeasonOrdinal(bucket.year, bucket.season);
      if (ord < minOrd) minOrd = ord;
      if (ord > maxOrd) maxOrd = ord;
    }

    const timeline: SeasonRecapKey[] = [];
    for (let ord = minOrd; ord <= maxOrd; ord += 1) {
      timeline.push(fromSeasonOrdinal(ord).key);
    }

    return {
      seasonTimeline: timeline,
      seasonTimelineSet: new Set<SeasonRecapKey>(timeline),
      hasCompletedBooks: true,
      minTimelineOrdinal: minOrd,
      maxTimelineOrdinal: maxOrd,
    };
  }, [recapData.bucketsByKey, recapData.currentSeasonKey]);

  const activeOrdinal = toSeasonOrdinal(activeBucket.year, activeBucket.season);
  const currentTimelineIndex = seasonTimeline.indexOf(activeBucket.key);
  const canStepPrev = activeOrdinal > minTimelineOrdinal;
  const canStepNext = activeOrdinal < maxTimelineOrdinal;

  const handleSelectSeason = (nextKey: SeasonRecapKey) => {
    setInternalSeasonKey(nextKey);
    onSelectSeasonKey?.(nextKey);
  };

  const handleStepSeason = (delta: -1 | 1) => {
    if (currentTimelineIndex >= 0) {
      const nextIndex = currentTimelineIndex + delta;
      if (nextIndex < 0 || nextIndex >= seasonTimeline.length) return;
      handleSelectSeason(seasonTimeline[nextIndex]);
      return;
    }
    if (delta === -1 && activeOrdinal > maxTimelineOrdinal) {
      handleSelectSeason(seasonTimeline[seasonTimeline.length - 1]);
    } else if (delta === 1 && activeOrdinal < minTimelineOrdinal) {
      handleSelectSeason(seasonTimeline[0]);
    }
  };

  const latestNonEmptyBucket = recapData.latestNonEmptyKey
    ? recapData.bucketsByKey[recapData.latestNonEmptyKey]
    : null;

  return (
    <section
      aria-label="계절 독서 리캡"
      className="bg-bg-surface border-border-default overflow-hidden rounded-2xl border p-4 sm:p-5"
    >
      {/* 헤더: 계절 네비게이션 + 계절 칩 */}
      <div className="border-border-default flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8 rounded-lg"
            aria-label="이전 계절"
            disabled={!canStepPrev}
            onClick={() => handleStepSeason(-1)}
          >
            <ChevronLeft className="size-4" />
          </Button>

          <div className="flex flex-col gap-0.5">
            <h2 className="typo-heading-sm text-text-primary">
              {activeBucket.label}
            </h2>
            <Popover open={seasonPickerOpen} onOpenChange={setSeasonPickerOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="계절 기간 선택"
                  className="typo-caption text-text-secondary hover:bg-bg-surface-hover hover:text-text-primary focus-visible:ring-ring/50 -ml-1.5 inline-flex w-fit cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 transition-colors outline-none focus-visible:ring-2"
                >
                  <span>{activeBucket.rangeLabel}</span>
                  <ChevronDown className="size-3 shrink-0" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="start"
                className="max-h-72 w-64 overflow-y-auto p-1.5"
              >
                {!hasCompletedBooks ? (
                  <p className="typo-body-sm text-text-secondary px-2.5 py-3 text-center">
                    등록된 완독 기록이 아직 없어요
                  </p>
                ) : (
                  <div className="flex flex-col gap-0.5">
                    {[...seasonTimeline].reverse().map((key) => {
                      const parsed = parseSeasonRecapKey(key);
                      if (!parsed) return null;
                      const bucket = recapData.getBucket(
                        parsed.year,
                        parsed.season,
                      );
                      const isCurrentSelected = bucket.key === activeBucket.key;
                      return (
                        <button
                          key={bucket.key}
                          type="button"
                          onClick={() => {
                            handleSelectSeason(bucket.key);
                            setSeasonPickerOpen(false);
                          }}
                          className={cn(
                            "hover:bg-bg-surface-hover focus-visible:ring-ring/50 flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-2",
                            isCurrentSelected && "bg-bg-surface-hover",
                          )}
                        >
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span
                              className={cn(
                                "text-xs",
                                isCurrentSelected
                                  ? "text-text-primary font-semibold"
                                  : "text-text-primary font-medium",
                              )}
                            >
                              {bucket.label}
                            </span>
                            <span className="text-text-tertiary text-[11px] tabular-nums">
                              {bucket.rangeLabel}
                            </span>
                          </div>
                          <span className="text-text-secondary shrink-0 text-xs font-medium tabular-nums">
                            {bucket.books.length}권
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </PopoverContent>
            </Popover>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8 rounded-lg"
            aria-label="다음 계절"
            disabled={!canStepNext}
            onClick={() => handleStepSeason(1)}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>

        <div
          role="group"
          aria-label="계절 선택"
          className="flex flex-wrap gap-1.5"
        >
          {SEASON_ORDER.map((season) => {
            const bucket = recapData.getBucket(parsedActive.year, season);
            const meta = PASSPORT_SEASONS[season];
            const isSelected = season === activeBucket.season;
            const isInTimeline = seasonTimelineSet.has(bucket.key);
            return (
              <button
                key={bucket.key}
                type="button"
                disabled={!isInTimeline}
                aria-pressed={isSelected}
                onClick={() => handleSelectSeason(bucket.key)}
                className={cn(
                  "focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2",
                  !isInTimeline
                    ? "border-border-default bg-bg-base text-text-secondary cursor-not-allowed opacity-40"
                    : isSelected
                      ? "text-text-primary cursor-pointer font-semibold"
                      : "border-border-default bg-bg-base text-text-secondary hover:border-border-hover hover:text-text-primary cursor-pointer",
                )}
                style={
                  isSelected
                    ? {
                        borderColor: meta.color,
                        backgroundColor: `color-mix(in srgb, ${meta.color} 14%, var(--color-bg-surface))`,
                      }
                    : undefined
                }
              >
                <span>{meta.label}</span>
                <span
                  className={cn(
                    "text-[11px] tabular-nums",
                    isSelected ? "text-text-secondary" : "text-text-tertiary",
                  )}
                >
                  {bucket.books.length}권
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 요약 스트립 */}
      <div className="text-text-tertiary flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3 text-[13px] sm:gap-x-5">
        {activeBucket.books.length === 0 ? (
          <span>
            완독 기록{" "}
            <strong className="text-text-primary font-semibold tabular-nums">
              0권
            </strong>
          </span>
        ) : (
          <>
            <span>
              <strong className="text-text-primary font-semibold tabular-nums">
                {activeBucket.books.length}권
              </strong>{" "}
              완독
            </span>
            <span>
              <strong className="text-text-primary font-semibold tabular-nums">
                {activeBucket.totalPages.toLocaleString()}p
              </strong>
            </span>
            <span>
              평균{" "}
              <strong className="text-text-primary font-semibold tabular-nums">
                ★
                {activeBucket.averageRating !== null
                  ? activeBucket.averageRating.toFixed(1)
                  : "-"}
              </strong>
            </span>
            {activeBucket.topGenre ? (
              <span>
                최다 장르{" "}
                <strong className="text-text-primary font-semibold">
                  {activeBucket.topGenre}
                </strong>
              </span>
            ) : null}
          </>
        )}
      </div>

      {/* Adaptive Layout: 0권 / 1~2권 / 3권+ */}
      {activeBucket.books.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-11 text-center">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-full"
            style={{
              backgroundColor: `color-mix(in srgb, ${seasonMeta.color} 14%, transparent)`,
              color: seasonMeta.color,
            }}
          >
            <BookOpen className="size-5" />
          </span>
          <h3 className="typo-heading-sm text-text-primary">
            {activeBucket.label}엔 잠시 숨을 고른 계절이에요
          </h3>
          <p className="typo-body-sm text-text-secondary max-w-[34ch] break-keep">
            완독으로 남긴 책이 아직 없어요. 가장 최근 기록이 있는 계절 책장으로
            바로 이동해볼 수 있어요.
          </p>
          {latestNonEmptyBucket &&
          latestNonEmptyBucket.key !== activeBucket.key ? (
            <Button
              type="button"
              size="sm"
              onClick={() => handleSelectSeason(latestNonEmptyBucket.key)}
            >
              {latestNonEmptyBucket.label} 리캡 보러가기
              <ChevronRight className="size-4" />
            </Button>
          ) : null}
        </div>
      ) : activeBucket.books.length < 3 ? (
        <div>
          <div
            className="flex flex-wrap justify-center gap-7 px-3 pt-6 pb-4"
            style={{ perspective: "1400px" }}
          >
            {activeBucket.books.map((book) => {
              return (
                <button
                  key={book.userBook.id}
                  type="button"
                  onClick={() => setSelectedBook(book)}
                  className="group focus-visible:ring-ring/50 flex w-[190px] cursor-pointer flex-col items-center gap-3 rounded-xl p-2 text-center outline-none focus-visible:ring-2"
                >
                  <div
                    className="relative h-[204px] w-[136px] transition-transform duration-300 ease-out group-hover:-translate-y-1 motion-reduce:transition-none"
                    style={{
                      transformStyle: "preserve-3d",
                      transform: "rotateY(16deg)",
                    }}
                  >
                    <div
                      aria-hidden="true"
                      className="absolute top-[1px] bottom-[1px] w-[22px] rounded-l-[3px] border border-black/15 brightness-90 dark:border-white/10"
                      style={{
                        left: "-11px",
                        backgroundColor: seasonMeta.color,
                        transform: "rotateY(-90deg)",
                      }}
                    />
                    <div
                      className="absolute inset-0 overflow-hidden rounded-[4px] border border-black/15 shadow-[0_22px_36px_-16px_rgba(0,0,0,0.38)] dark:border-white/15 dark:shadow-[0_22px_36px_-14px_rgba(0,0,0,0.72)]"
                      style={{ transform: "translateZ(11px)" }}
                    >
                      <BookCoverArtwork
                        book={book}
                        seasonColor={seasonMeta.color}
                        highRes
                      />
                    </div>
                  </div>

                  <div className="w-full space-y-1">
                    <div className="typo-label-md text-text-primary line-clamp-2 break-keep">
                      {book.userBook.book.title}
                    </div>
                    <div className="text-text-secondary truncate text-xs">
                      {book.userBook.book.author || "저자 미상"}
                    </div>
                    <div className="flex items-center justify-center gap-2.5 text-[11px] tabular-nums">
                      <span className="text-text-tertiary">
                        {book.pages.toLocaleString()}p
                      </span>
                      <span className="text-text-secondary">
                        {formatStars(book.userBook.rating)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="typo-caption text-text-tertiary pb-1 text-center">
            책을 눌러 계절 리캡 기록을 확인해보세요
          </p>
        </div>
      ) : (
        <SeasonalRecapShelf
          key={activeBucket.key}
          books={activeBucket.books}
          seasonColor={seasonMeta.color}
          onSelectBook={setSelectedBook}
        />
      )}

      <SeasonalRecapDetailSheet
        book={selectedBook}
        seasonLabel={activeBucket.label}
        seasonColor={seasonMeta.color}
        open={selectedBook !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedBook(null);
        }}
        onOpenBookDetail={(userBookId) => openBook(userBookId)}
      />
    </section>
  );
}
