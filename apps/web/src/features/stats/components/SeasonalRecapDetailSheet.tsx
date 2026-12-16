import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import PassportStampSvg from "@/features/stats/components/PassportStampSvg";
import { BookCoverArtwork } from "@/features/stats/components/SeasonalRecapShelf";
import { PASSPORT_SEASONS } from "@/features/stats/lib/passport";
import type { SeasonalRecapBook } from "@/features/stats/lib/seasonalRecap";
import { useBookDetail } from "@/hooks/useBookDetail";

type SeasonalRecapDetailSheetProps = {
  book: SeasonalRecapBook | null;
  seasonLabel: string;
  seasonColor: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenBookDetail: (userBookId: string) => void;
};

function stripHtmlTags(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function formatShortDate(dateStr: string | null): string {
  if (!dateStr) return "날짜 미상";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return "날짜 미상";
  return `${match[1].slice(2)}.${match[2]}.${match[3]}`;
}

function formatStars(rating: number | null): string {
  if (!rating || rating < 1) return "별점 없음";
  const rounded = Math.min(5, Math.max(1, Math.round(rating)));
  return "★".repeat(rounded) + "☆".repeat(5 - rounded);
}

export default function SeasonalRecapDetailSheet({
  book,
  seasonLabel,
  seasonColor,
  open,
  onOpenChange,
  onOpenBookDetail,
}: SeasonalRecapDetailSheetProps) {
  const userBookId = open && book ? book.userBook.id : null;
  const { data: detailData, isNotesLoading } = useBookDetail(userBookId);

  if (!book) return null;

  const bookInfo = book.userBook.book;
  const seasonMeta = PASSPORT_SEASONS[book.stamp.season];
  const notesMd = (detailData?.notes_md ?? book.userBook.notes_md ?? "").trim();
  const plainDescription = stripHtmlTags(bookInfo.description);

  const daysText =
    book.stayDays === null
      ? "차곡차곡"
      : book.stayDays <= 1
        ? "하루 만에"
        : `${book.stayDays}일 동안`;

  const journeySentence =
    book.pages > 0
      ? `${seasonLabel}, ${daysText} ${book.pages.toLocaleString()}페이지를 함께 걸었어요.`
      : `${seasonLabel}, ${daysText} 이 책과 함께했어요.`;

  const dateRangeText = book.userBook.start_date
    ? `${formatShortDate(book.userBook.start_date)} → ${formatShortDate(book.userBook.end_date)}`
    : `${formatShortDate(book.userBook.end_date)} 완독`;

  const handleOpenEdit = () => {
    onOpenChange(false);
    onOpenBookDetail(book.userBook.id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="bg-bg-surface border-border-default max-h-[90dvh] gap-0 overflow-hidden p-0 sm:max-w-[820px]"
      >
        <div className="border-border-default flex items-center justify-between border-b px-5 py-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            <ArrowLeft className="size-4" />
            책장으로
          </Button>
          <span className="typo-label-sm text-text-secondary font-semibold">
            {seasonLabel} 리캡
          </span>
        </div>

        <div className="grid max-h-[calc(90dvh-60px)] grid-cols-1 items-start gap-6 overflow-y-auto p-5 sm:p-6 md:grid-cols-[minmax(0,1.35fr)_minmax(190px,0.85fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="text-text-primary inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  borderColor: `color-mix(in srgb, ${seasonColor} 45%, var(--color-border-default))`,
                  backgroundColor: `color-mix(in srgb, ${seasonColor} 14%, var(--color-bg-surface))`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: seasonColor }}
                />
                {seasonMeta.label}
              </span>
              <span className="bg-bg-surface-subtitle text-text-secondary rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
                {book.genreLabel}
              </span>
              {book.badges.map((badge) => (
                <span
                  key={badge.short}
                  className="bg-accent-indigo/15 text-accent-indigo-text rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                >
                  {badge.short} · {badge.label}
                </span>
              ))}
            </div>

            <DialogHeader className="text-left">
              <DialogTitle className="typo-heading-md text-text-primary break-keep sm:text-2xl">
                {bookInfo.title}
              </DialogTitle>
              <DialogDescription className="typo-body-sm text-text-secondary">
                {bookInfo.author || "저자 미상"}
                {bookInfo.publisher ? ` · ${bookInfo.publisher}` : ""}
                {book.pages > 0 ? ` · ${book.pages.toLocaleString()}p` : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="bg-bg-base border-border-default flex items-center gap-3.5 rounded-2xl border p-3.5">
              <div className="shrink-0">
                <PassportStampSvg stamp={book.stamp} size={64} />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="typo-label-md text-text-primary break-keep">
                  {journeySentence}
                </p>
                <p className="typo-caption text-text-secondary tabular-nums">
                  {dateRangeText} · {formatStars(book.userBook.rating)}
                </p>
              </div>
            </div>

            {isNotesLoading ? (
              <div
                aria-label="독서 메모 불러오는 중"
                className="bg-bg-base border-border-default space-y-2 rounded-xl border p-4"
              >
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : notesMd ? (
              <div className="space-y-3">
                <div
                  className="bg-bg-base rounded-r-xl border-l-[3px] px-4 py-3.5"
                  style={{ borderLeftColor: seasonColor }}
                >
                  <span className="typo-caption text-text-tertiary mb-1.5 block font-semibold">
                    남긴 독서 메모
                  </span>
                  <p className="typo-body-sm text-text-body whitespace-pre-line">
                    {notesMd}
                  </p>
                </div>
                <div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleOpenEdit}
                  >
                    독서 기록 수정하기
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {plainDescription ? (
                  <div className="bg-bg-base border-border-default rounded-xl border px-3.5 py-3">
                    <span className="typo-caption text-text-tertiary mb-1 block font-semibold">
                      책 소개
                    </span>
                    <p className="typo-body-sm text-text-secondary line-clamp-3">
                      {plainDescription}
                    </p>
                  </div>
                ) : null}

                <div className="border-border-hover bg-bg-base/70 flex flex-col items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed px-4 py-5 text-center">
                  <p className="typo-body-sm text-text-secondary break-keep">
                    아직 남긴 독서 메모가 없어요.
                    <br />이 계절의 기억을 한 줄 남겨보세요.
                  </p>
                  <Button type="button" size="sm" onClick={handleOpenEdit}>
                    메모 남기기
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="order-first flex flex-col items-center md:order-last">
            <div className="border-border-default aspect-[2/3] w-full max-w-[160px] overflow-hidden rounded-xl border shadow-[0_20px_40px_-18px_rgba(0,0,0,0.36)] md:max-w-[230px]">
              <BookCoverArtwork book={book} seasonColor={seasonColor} />
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
