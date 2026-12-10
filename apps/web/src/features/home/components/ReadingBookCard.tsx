import { Progress } from "@/components/ui/progress";
import { calculateProgressValue } from "@/features/books/detail/lib/bookDetailFormRules";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import type { UserBookWithInfo } from "@/shared/types/db";
import { formatAuthor } from "@/shared/utils/formatAuthor";
import ReadingQuickActions from "./ReadingQuickActions";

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
  const progressValue = calculateProgressValue(
    item.current_page,
    totalPageCount,
  );
  const thumbnailSrc = toProxiedThumbnailSrc(item.book.thumbnail);

  return (
    <article className="group border-border-default bg-bg-surface hover:border-border-hover hover:bg-bg-surface-hover has-[button[data-card-trigger='true']:focus-visible]:ring-ring relative w-full cursor-pointer overflow-hidden rounded-xl border p-0 text-left whitespace-normal transition-[background-color,border-color,opacity] duration-150 active:opacity-80 has-[button[data-card-trigger='true']:focus-visible]:ring-2 has-[button[data-card-trigger='true']:focus-visible]:ring-offset-2 sm:h-100">
      <div className="flex h-full w-full flex-row gap-3 p-3 sm:grid sm:grid-rows-5 sm:gap-0 sm:p-0">
        <div className="bg-bg-surface-subtitle relative h-28 w-19 shrink-0 overflow-hidden rounded-md sm:row-span-3 sm:h-full sm:w-full sm:rounded-none">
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

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:row-span-2 sm:min-h-0 sm:justify-start sm:p-3">
          <div className="min-w-0 shrink-0 overflow-hidden sm:h-15">
            <button
              type="button"
              data-card-trigger="true"
              onClick={() => onOpenBook(item.id)}
              className="typo-label-md text-text-primary line-clamp-1 w-full cursor-pointer text-left outline-none after:absolute after:inset-0 after:z-10 after:content-[''] sm:line-clamp-2"
            >
              {item.book.title}
            </button>
            <p className="typo-label-sm text-text-secondary mt-0.5 truncate">
              {formatAuthor(item.book.author)}
            </p>
          </div>

          {showQuickActions ? (
            <div className="relative z-20 shrink-0 sm:h-8">
              <ReadingQuickActions
                disabled={isUpdatingStatus && pendingUserBookId === item.id}
                onComplete={() => onComplete(item.id)}
                onQuit={() => onQuit(item.id)}
              />
            </div>
          ) : (
            <div className="relative z-20 hidden h-8 shrink-0 sm:block" />
          )}

          {hasPageInfo ? (
            <div className="shrink-0 space-y-1 sm:mt-auto">
              <div className="typo-label-sm text-text-secondary flex items-center justify-between gap-2 tabular-nums">
                <span>
                  {currentPage} / {totalPageCount} 페이지
                </span>
                <span className="sm:hidden">{progressValue}%</span>
              </div>
              <Progress
                value={progressValue}
                className="bg-bg-surface-subtitle h-1.5 sm:h-2"
              />
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
