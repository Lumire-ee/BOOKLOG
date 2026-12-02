import BookDetailForm from "./BookDetailForm";
import { useBookDetail } from "@/hooks/useBookDetail";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import { THUMB_SIZES } from "@/shared/constants/thumbnail";
import { formatAuthor } from "@/shared/utils/formatAuthor";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Loader } from "lucide-react";

type BookDetailModalContentProps = {
  userBookId: string;
};

export default function BookDetailModalContent({
  userBookId,
}: BookDetailModalContentProps) {
  const { data, loading, isError, refetch } = useBookDetail(userBookId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader className="text-text-secondary animation-duration-[2s] h-6 w-6 animate-spin" />
      </div>
    );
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
      <div className="flex min-w-0 items-center gap-4 px-1 sm:gap-6 sm:pr-8 sm:pl-3">
        {data.book.thumbnail ? (
          <img
            src={toProxiedThumbnailSrc(data.book.thumbnail, THUMB_SIZES.SMALL)}
            alt={data.book.title}
            className="h-24 w-16 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="bg-bg-surface-subtitle h-24 w-16 shrink-0 rounded-md" />
        )}

        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <div className="min-w-0">
            <p className="typo-heading-md text-text-primary line-clamp-2 break-words leading-snug">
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

      <BookDetailForm key={userBookId} userBookId={userBookId} data={data} />
    </div>
  );
}

