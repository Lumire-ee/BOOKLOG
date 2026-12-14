import { AlertCircle, BookOpen } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import BookListRow from "@/features/books/components/BookListRow";
import type { UserBookWithInfo } from "@/shared/types/db";
import { useRef, useState, type ReactNode } from "react";
import ReadingBookCard from "./ReadingBookCard";
import HomeBookSectionSkeleton from "./HomeBookSectionSkeleton";
import { useReadingQuickActions } from "../hooks/useReadingQuickActions";

type HomeBookSectionProps = {
  title: string;
  loading: boolean;
  isError: boolean;
  items: UserBookWithInfo[];
  emptyText: string;
  onOpenBook: (userBookId: string) => void;
  renderRight?: (item: UserBookWithInfo) => ReactNode;
  layout?: "row" | "card";
  showQuickActions?: boolean;
};

export default function HomeBookSection({
  title,
  loading,
  isError,
  items,
  emptyText,
  onOpenBook,
  renderRight,
  layout = "row",
  showQuickActions = false,
}: HomeBookSectionProps) {
  const isCardLayout = layout === "card";
  const showCarouselControls =
    isCardLayout && !loading && !isError && items.length > 1;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeCardIndex, setActiveCardIndex] = useState(0);
  const { updateStatus, pendingVariables, isUpdatingStatus } =
    useReadingQuickActions();

  const clampedActiveIndex =
    items.length > 0 ? Math.min(activeCardIndex, items.length - 1) : 0;

  const handleCarouselScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller || items.length <= 1) return;

    const children = scroller.children;
    let closestIndex = 0;
    let minDistance = Number.POSITIVE_INFINITY;

    for (let index = 0; index < children.length; index += 1) {
      const child = children[index] as HTMLElement;
      const distance = Math.abs(child.offsetLeft - scroller.scrollLeft);
      if (distance < minDistance) {
        minDistance = distance;
        closestIndex = index;
      }
    }

    if (closestIndex !== activeCardIndex) {
      setActiveCardIndex(closestIndex);
    }
  };

  const handleSelectCarouselCard = (index: number) => {
    const scroller = scrollerRef.current;
    const target = scroller?.children[index] as HTMLElement | undefined;
    if (!scroller || !target) return;

    scroller.scrollTo({
      left: target.offsetLeft,
      behavior: "smooth",
    });
    setActiveCardIndex(index);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="typo-heading-sm text-text-primary">{title}</h2>
        {showCarouselControls ? (
          <span
            aria-live="polite"
            className="typo-label-sm text-text-secondary tabular-nums sm:hidden"
          >
            {clampedActiveIndex + 1} / {items.length}
          </span>
        ) : null}
      </div>
      <div className="mt-4">
        {loading ? (
          <HomeBookSectionSkeleton layout={layout} />
        ) : isError ? (
          <StateFallback
            variant="dashed"
            tone="danger"
            role="alert"
            icon={AlertCircle}
            title="책 목록을 불러오지 못했습니다."
          />
        ) : items.length === 0 ? (
          <StateFallback variant="dashed" icon={BookOpen} title={emptyText} />
        ) : (
          <>
            {isCardLayout ? (
              <>
                <div
                  ref={scrollerRef}
                  onScroll={handleCarouselScroll}
                  className="flex w-full min-w-0 snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto overscroll-x-contain pb-1 [-ms-overflow-style:none] sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden"
                >
                  {items.map((item, index) => (
                    <div
                      key={item.id}
                      className={`flex min-w-0 shrink-0 snap-start sm:w-auto ${
                        items.length > 1 ? "w-[86%]" : "w-full"
                      }`}
                    >
                      <ReadingBookCard
                        item={item}
                        isPriority={index === 0}
                        onOpenBook={onOpenBook}
                        showQuickActions={showQuickActions}
                        isUpdatingStatus={isUpdatingStatus}
                        pendingUserBookId={pendingVariables?.userBookId}
                        onComplete={(userBookId) =>
                          updateStatus({
                            userBookId,
                            status: "completed",
                            totalPageCount:
                              item.page_count_override ?? item.book.page_count,
                            previousSnapshot: {
                              status: item.status,
                              start_date: item.start_date,
                              end_date: item.end_date,
                              current_page: item.current_page,
                            },
                          })
                        }
                        onQuit={(userBookId) =>
                          updateStatus({
                            userBookId,
                            status: "quit",
                            previousSnapshot: {
                              status: item.status,
                              start_date: item.start_date,
                              end_date: item.end_date,
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                {showCarouselControls ? (
                  <div
                    role="tablist"
                    aria-label="읽고 있는 도서 페이지 이동"
                    className="mt-2 flex items-center justify-center gap-0.5 sm:hidden"
                  >
                    {items.map((item, index) => {
                      const isActive = index === clampedActiveIndex;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-label={`${index + 1}번째 도서(${item.book.title})로 이동`}
                          onClick={() => handleSelectCarouselCard(index)}
                          className="focus-visible:ring-ring/50 inline-flex min-h-6 min-w-6 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2"
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 rounded-full transition-[width,background-color] duration-250 ease-out ${
                              isActive
                                ? "bg-accent-indigo w-4.5"
                                : "bg-border-hover w-1.5"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </>
            ) : (
              <div className="grid w-full min-w-0 gap-2 md:grid-cols-2">
                {items.map((item) => (
                  <BookListRow
                    key={item.id}
                    thumbnail={item.book.thumbnail!}
                    title={item.book.title}
                    author={item.book.author}
                    onClick={() => onOpenBook(item.id)}
                    right={renderRight?.(item)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
