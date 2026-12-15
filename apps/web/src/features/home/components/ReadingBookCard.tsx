import { Flower2, Leaf, Snowflake, Sun } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { calculateProgressValue } from "@/features/books/detail/lib/bookDetailFormRules";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import type { UserBookWithInfo } from "@/shared/types/db";
import { formatAuthor } from "@/shared/utils/formatAuthor";
import ReadingQuickActions from "./ReadingQuickActions";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})/;

function parseDateParts(dateStr: string | null) {
  if (!dateStr) return null;
  const match = DATE_ONLY_PATTERN.exec(dateStr.trim());
  if (!match) return null;
  return {
    year: match[1],
    month: match[2],
    monthNum: Number(match[2]),
    day: match[3],
  };
}

function formatShortStartDate(startDate: string | null): string | null {
  const parts = parseDateParts(startDate);
  if (!parts) return null;
  return `${parts.year.slice(-2)}.${parts.month}.${parts.day}`;
}

function getSeasonInfo(startDate: string | null) {
  const parts = parseDateParts(startDate);
  const month = parts ? parts.monthNum : new Date().getMonth() + 1;
  if (month >= 3 && month <= 5) return { label: "봄", Icon: Flower2 };
  if (month >= 6 && month <= 8) return { label: "여름", Icon: Sun };
  if (month >= 9 && month <= 11) return { label: "가을", Icon: Leaf };
  return { label: "겨울", Icon: Snowflake };
}

type ReadingBookCardProps = {
  item: UserBookWithInfo;
  isPriority?: boolean;
  onOpenBook: (userBookId: string) => void;
  showQuickActions: boolean;
  isUpdatingStatus: boolean;
  pendingUserBookId: string | undefined;
  onComplete: (userBookId: string) => void;
  onQuit: (userBookId: string) => void;
};

export default function ReadingBookCard({
  item,
  isPriority = false,
  onOpenBook,
  showQuickActions,
  isUpdatingStatus,
  pendingUserBookId,
  onComplete,
  onQuit,
}: ReadingBookCardProps) {
  const totalPageCount = item.page_count_override ?? item.book.page_count;
  const currentPage = item.current_page ?? 0;
  const hasPageInfo =
    item.current_page !== null && totalPageCount !== null && totalPageCount > 0;
  const hasCurrentPageOnly =
    !hasPageInfo && item.current_page !== null && item.current_page > 0;
  const progressValue = calculateProgressValue(
    item.current_page,
    totalPageCount,
  );
  const remainingPages = hasPageInfo
    ? Math.max(0, totalPageCount - currentPage)
    : 0;
  const thumbnailSrc = toProxiedThumbnailSrc(item.book.thumbnail);
  const season = getSeasonInfo(item.start_date);
  const SeasonIcon = season.Icon;
  const shortStartDate = formatShortStartDate(item.start_date);

  return (
    <article className="group border-border-default bg-bg-surface hover:border-border-hover hover:bg-bg-surface-hover has-[button[data-card-trigger='true']:focus-visible]:ring-ring relative flex h-full w-full cursor-pointer flex-col overflow-hidden rounded-xl border p-0 text-left whitespace-normal transition-[background-color,border-color,opacity] duration-150 active:opacity-80 has-[button[data-card-trigger='true']:focus-visible]:ring-2 has-[button[data-card-trigger='true']:focus-visible]:ring-offset-2 sm:h-100">
      <div className="border-border-default bg-accent-indigo/10 text-accent-indigo-text flex shrink-0 items-center justify-between border-b px-3 py-1 text-[10px] font-semibold tracking-wider">
        <span>BOARDING</span>
        <span
          title={
            shortStartDate
              ? `${season.label} · ${shortStartDate} 시작`
              : season.label
          }
          className="inline-flex items-center gap-1 tabular-nums"
        >
          <SeasonIcon aria-hidden="true" className="size-3 shrink-0" />
          {shortStartDate ? <span>{shortStartDate}</span> : null}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 flex-row gap-3 p-3 sm:flex-col sm:gap-0 sm:p-0">
        <div className="bg-bg-surface-subtitle relative h-28 w-19 shrink-0 overflow-hidden rounded-md sm:min-h-0 sm:w-full sm:flex-1 sm:rounded-none">
          {thumbnailSrc ? (
            <>
              <div
                aria-hidden="true"
                style={{ backgroundImage: `url("${thumbnailSrc}")` }}
                className="pointer-events-none absolute inset-0 hidden scale-110 bg-cover bg-center blur-xl sm:block"
              />
              <img
                src={thumbnailSrc}
                alt={item.book.title}
                loading={isPriority ? "eager" : "lazy"}
                fetchPriority={isPriority ? "high" : "auto"}
                decoding={isPriority ? "sync" : "async"}
                className="relative z-10 h-full w-full object-cover sm:object-contain"
              />
            </>
          ) : (
            <div className="bg-bg-surface-subtitle text-text-secondary flex h-full w-full items-center justify-center text-xs">
              표지 없음
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:flex-none sm:justify-start sm:p-3">
          <div className="min-w-0 shrink-0 overflow-hidden sm:h-15">
            <button
              type="button"
              data-card-trigger="true"
              onClick={() => onOpenBook(item.id)}
              className="typo-label-md text-text-primary line-clamp-1 min-h-5 w-full cursor-pointer text-left outline-none after:absolute after:inset-0 after:z-10 after:content-[''] sm:line-clamp-2"
            >
              {item.book.title}
            </button>
            <p className="typo-label-sm text-text-secondary mt-0.5 min-h-4 truncate">
              {formatAuthor(item.book.author) || "\u00A0"}
            </p>
          </div>

          {showQuickActions ? (
            <div className="relative z-20 shrink-0 sm:h-8">
              <ReadingQuickActions
                bookTitle={item.book.title}
                disabled={isUpdatingStatus && pendingUserBookId === item.id}
                onComplete={() => onComplete(item.id)}
                onQuit={() => onQuit(item.id)}
              />
            </div>
          ) : (
            <div className="relative z-20 hidden h-8 shrink-0 sm:block" />
          )}

          {hasPageInfo ? (
            <div className="border-border-hover shrink-0 space-y-1 border-t border-dashed pt-2 sm:mt-auto">
              <div className="typo-label-sm text-text-secondary flex items-center justify-between gap-2 tabular-nums">
                <span>
                  {currentPage} / {totalPageCount}p
                </span>
                <span>
                  {remainingPages === 0 ? "100%" : `${remainingPages}km`}
                </span>
              </div>
              <div className="relative flex items-center py-1">
                <Progress
                  aria-label={`${item.book.title} 독서 진행도`}
                  value={progressValue}
                  className="bg-bg-surface-subtitle h-1.5 sm:h-2"
                />
                <span
                  aria-hidden="true"
                  style={{
                    left: `${Math.max(6, Math.min(94, progressValue))}%`,
                  }}
                  className="border-border-hover bg-bg-surface text-accent-indigo dark:text-text-primary pointer-events-none absolute top-1/2 flex size-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border shadow-xs"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="size-3"
                  >
                    <path
                      d="M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                      transform="rotate(90 12 12)"
                    />
                  </svg>
                </span>
              </div>
            </div>
          ) : hasCurrentPageOnly ? (
            <div className="border-border-hover shrink-0 border-t border-dashed pt-2 sm:mt-auto">
              <div className="typo-label-sm text-text-secondary flex items-center justify-between gap-2 tabular-nums">
                <span>{currentPage}p 읽음</span>
                <span className="text-text-tertiary">총 페이지 미입력</span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
