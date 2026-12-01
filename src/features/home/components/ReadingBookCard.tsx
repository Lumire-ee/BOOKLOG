import { Progress } from "@/components/ui/progress";
import { calculateProgressValue } from "@/features/books/detail/lib/bookDetailFormRules";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import type { UserBookWithInfo } from "@/shared/types/db";
import { formatAuthor } from "@/shared/utils/formatAuthor";
import BookItemMenu from "./BookItemMenu";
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
  onDelete: (userBookId: string) => void;
  isDeleting: boolean;
  deletingUserBookId: string | undefined;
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
  onDelete,
  isDeleting,
  deletingUserBookId,
}: ReadingBookCardProps) {
  const totalPageCount = item.page_count_override ?? item.book.page_count;
  const currentPage = item.current_page ?? 0;
  const hasPageInfo =
    item.current_page !== null && totalPageCount !== null && totalPageCount > 0;
  const progressValue = calculateProgressValue(
    item.current_page,
    totalPageCount,
  );
  const isDeletingCurrent = isDeleting && deletingUserBookId === item.id;
  const thumbnailSrc = toProxiedThumbnailSrc(item.book.thumbnail);

  return (
    <article className="group border-border-default bg-bg-elevated hover:bg-bg-surface-hover active:bg-bg-surface-hover/80 has-[button[data-quick-action='true']:hover]:bg-bg-elevated has-[button[data-item-menu='true']:hover]:bg-bg-elevated has-[button[data-card-trigger='true']:focus-visible]:ring-ring relative h-100 w-full cursor-pointer overflow-hidden rounded-lg border p-0 text-left whitespace-normal transition-[background-color,transform] duration-150 active:scale-[0.99] has-[button[data-card-trigger='true']:focus-visible]:ring-2 has-[button[data-card-trigger='true']:focus-visible]:ring-offset-2">
      <div className="grid h-full w-full grid-rows-5">
        <div className="bg-bg-surface-subtitle relative row-span-3 w-full overflow-hidden">
          <div className="absolute top-2 right-2 z-20">
            <BookItemMenu
              bookTitle={item.book.title}
              onEdit={() => onOpenBook(item.id)}
              onDelete={() => onDelete(item.id)}
              isDeleting={isDeletingCurrent}
              triggerClassName="opacity-100 pointer-events-auto transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-focus-within:pointer-events-auto"
            />
          </div>

          {thumbnailSrc ? (
            <>
              <img
                src={thumbnailSrc}
                alt=""
                aria-hidden="true"
                loading="lazy"
                fetchPriority="low"
                decoding="async"
                className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
              />
              <img
                src={thumbnailSrc}
                alt={item.book.title}
                loading={isPriority ? "eager" : "lazy"}
                fetchPriority={isPriority ? "high" : "auto"}
                decoding="async"
                className="relative h-full w-full object-contain"
              />
            </>
          ) : (
            <div className="bg-bg-surface-subtitle text-text-secondary flex h-full w-full items-center justify-center text-xs">
              표지 없음
            </div>
          )}
        </div>

        <div className="row-span-2 flex min-h-0 flex-col gap-2 p-3">
          <div className="h-15 min-w-0 shrink-0 overflow-hidden">
            <button
              type="button"
              data-card-trigger="true"
              onClick={() => onOpenBook(item.id)}
              className="typo-label-md text-text-primary line-clamp-2 w-full cursor-pointer text-left outline-none after:absolute after:inset-0 after:z-10 after:content-['']"
            >
              {item.book.title}
            </button>
            <p className="typo-label-sm text-text-secondary mt-0.5 truncate">
              {formatAuthor(item.book.author)}
            </p>
          </div>

          <div className="relative z-20 h-8 shrink-0">
            {showQuickActions ? (
              <ReadingQuickActions
                disabled={isUpdatingStatus && pendingUserBookId === item.id}
                onComplete={() => onComplete(item.id)}
                onQuit={() => onQuit(item.id)}
              />
            ) : null}
          </div>

          {hasPageInfo ? (
            <div className="mt-auto shrink-0 space-y-1">
              <p className="typo-label-sm text-text-secondary">
                {currentPage} / {totalPageCount} 페이지
              </p>
              <Progress
                value={progressValue}
                className="bg-bg-surface-subtitle h-2"
              />
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

