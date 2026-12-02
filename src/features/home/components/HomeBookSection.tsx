import { AlertCircle, BookOpen } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import BookListRow from "@/features/books/components/BookListRow";
import type { UserBookWithInfo } from "@/shared/types/db";
import type { ReactNode } from "react";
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
  const { updateStatus, pendingVariables, isUpdatingStatus } =
    useReadingQuickActions();

  return (
    <div>
      <h2 className="typo-heading-sm text-text-primary">{title}</h2>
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
          <StateFallback
            variant="dashed"
            icon={BookOpen}
            title={emptyText}
          />
        ) : (
          <>
            {isCardLayout ? (
              <div className="grid w-full min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item, index) => (
                  <ReadingBookCard
                    key={item.id}
                    item={item}
                    isPriority={index < 3}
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
                ))}
              </div>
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
