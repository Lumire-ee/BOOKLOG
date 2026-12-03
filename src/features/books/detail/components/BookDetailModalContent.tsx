import BookDetailForm from "./BookDetailForm";
import { useBookDetail } from "@/hooks/useBookDetail";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import { THUMB_SIZES } from "@/shared/constants/thumbnail";
import { formatAuthor } from "@/shared/utils/formatAuthor";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle } from "lucide-react";

type BookDetailModalContentProps = {
  userBookId: string;
  isExpanded?: boolean;
};

function BookDetailSkeleton() {
  return (
    <div className="flex w-full min-w-0 flex-1 flex-col space-y-4">
      <div className="border-divider flex min-w-0 items-center gap-4 border-b px-1 pb-4 sm:gap-5">
        <Skeleton className="h-24 w-16 shrink-0 rounded-md" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-5 w-3/4 rounded" />
          <Skeleton className="h-3.5 w-1/2 rounded" />
          <Skeleton className="h-3.5 w-1/3 rounded" />
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-5 w-20 rounded" />
        {Array.from({ length: 5 }, (_, i) => (
          <div
            key={i}
            className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]"
          >
            <Skeleton className="h-4 w-16 rounded" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
        ))}
      </div>

      <div className="flex flex-1 flex-col gap-2 pt-2">
        <Skeleton className="h-4 w-16 rounded" />
        <Skeleton className="min-h-44 flex-1 rounded-md sm:min-h-52" />
      </div>
    </div>
  );
}

export default function BookDetailModalContent({
  userBookId,
  isExpanded = false,
}: BookDetailModalContentProps) {
  const { data, loading, isNotesLoading, isError, refetch } =
    useBookDetail(userBookId);

  if (loading) {
    return <BookDetailSkeleton />;
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-10">
        <AlertTriangle
          className="text-text-secondary h-10 w-10 stroke-[1.3]"
          aria-hidden="true"
        />
        <div className="space-y-2 text-center">
          <p className="typo-heading-md text-text-primary">
            현재 정보를 불러오지 못했습니다.
          </p>
          <p className="typo-label-xs text-text-secondary">
            잠시 후 다시 시도해주세요.
          </p>
        </div>
        <Button
          onClick={() => refetch()}
          variant="secondary"
          className="text-accent-red border-accent-red border"
        >
          다시 시도하기
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex w-full min-w-0 flex-1 flex-col space-y-4">
      <div className="border-divider flex min-w-0 items-center gap-4 border-b px-1 pb-4 sm:gap-5 sm:px-1">
        {data.book.thumbnail ? (
          <img
            src={toProxiedThumbnailSrc(data.book.thumbnail, THUMB_SIZES.SMALL)}
            alt={data.book.title}
            className="border-border-default h-24 w-16 shrink-0 rounded-md border object-cover"
          />
        ) : (
          <div className="bg-bg-surface-subtitle border-border-default h-24 w-16 shrink-0 rounded-md border" />
        )}

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <div className="min-w-0">
            <p className="typo-heading-md text-text-primary line-clamp-2 leading-snug break-words">
              {data.book.title}
            </p>
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="typo-label-sm text-text-secondary truncate">
              {formatAuthor(data.book.author)}
            </p>
            <p className="typo-label-sm text-text-secondary truncate">
              {data.book.publisher ?? "출판사 정보 없음"}
            </p>
          </div>
        </div>
      </div>

      <BookDetailForm
        key={userBookId}
        userBookId={userBookId}
        data={data}
        isExpanded={isExpanded}
        isNotesLoading={isNotesLoading}
      />
    </div>
  );
}
