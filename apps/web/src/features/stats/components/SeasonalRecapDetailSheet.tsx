import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, X } from "lucide-react";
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
import { cn } from "@/lib/utils";

type SeasonalRecapDetailSheetProps = {
  book: SeasonalRecapBook | null;
  seasonLabel: string;
  seasonColor: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenBookDetail: (userBookId: string) => void;
};

type ScrollMetrics = {
  isScrollable: boolean;
  canScrollUp: boolean;
  canScrollDown: boolean;
  thumbHeightPct: number;
  thumbTopPct: number;
};

const INITIAL_SCROLL_METRICS: ScrollMetrics = {
  isScrollable: false,
  canScrollUp: false,
  canScrollDown: false,
  thumbHeightPct: 100,
  thumbTopPct: 0,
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

function EditorialNotesScroll({
  notesMd,
  seasonColor,
}: {
  notesMd: string;
  seasonColor: string;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [metrics, setMetrics] = useState<ScrollMetrics>(INITIAL_SCROLL_METRICS);

  const syncMetrics = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, scrollHeight, clientHeight } = el;
    const maxScroll = Math.max(0, scrollHeight - clientHeight);
    const isScrollable = scrollHeight > clientHeight + 2;
    const canScrollUp = isScrollable && scrollTop > 4;
    const canScrollDown = isScrollable && scrollTop < maxScroll - 4;
    const thumbHeightPct = isScrollable
      ? Math.max(18, Math.min(100, (clientHeight / scrollHeight) * 100))
      : 100;
    const progress = maxScroll > 0 ? scrollTop / maxScroll : 0;
    const thumbTopPct = progress * (100 - thumbHeightPct);

    setMetrics((prev) => {
      if (
        prev.isScrollable === isScrollable &&
        prev.canScrollUp === canScrollUp &&
        prev.canScrollDown === canScrollDown &&
        Math.abs(prev.thumbHeightPct - thumbHeightPct) < 0.25 &&
        Math.abs(prev.thumbTopPct - thumbTopPct) < 0.25
      ) {
        return prev;
      }
      return {
        isScrollable,
        canScrollUp,
        canScrollDown,
        thumbHeightPct,
        thumbTopPct,
      };
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(syncMetrics);
    const handleScroll = () => syncMetrics();
    el.addEventListener("scroll", handleScroll, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => syncMetrics());
      observer.observe(el);
      if (el.firstElementChild) {
        observer.observe(el.firstElementChild);
      }
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", handleScroll);
      observer?.disconnect();
    };
  }, [notesMd, syncMetrics]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div
        className="bg-bg-base relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-r-2xl border-l-[3px]"
        style={{ borderLeftColor: seasonColor }}
      >
        <div className="shrink-0 px-4 pt-3.5 pb-1.5">
          <span className="typo-caption text-text-tertiary block font-semibold">
            남긴 독서 메모
          </span>
        </div>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            ref={scrollRef}
            role="region"
            aria-label="남긴 독서 메모"
            tabIndex={0}
            className="focus-visible:ring-ring/50 min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain px-4 pt-0.5 pr-6 pb-4 outline-none [-ms-overflow-style:none] focus-visible:ring-2 focus-visible:ring-inset [&::-webkit-scrollbar]:hidden"
          >
            <p className="typo-body-sm text-text-body leading-relaxed whitespace-pre-line">
              {notesMd}
            </p>
          </div>

          {/* 상단 동적 페이드 마스크 */}
          <div
            aria-hidden="true"
            data-testid="notes-fade-top"
            className={cn(
              "from-bg-base pointer-events-none absolute inset-x-0 top-0 h-7 bg-gradient-to-b to-transparent transition-opacity duration-200",
              metrics.canScrollUp ? "opacity-100" : "opacity-0",
            )}
          />

          {/* 하단 동적 페이드 마스크 */}
          <div
            aria-hidden="true"
            data-testid="notes-fade-bottom"
            className={cn(
              "from-bg-base pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t to-transparent transition-opacity duration-200",
              metrics.canScrollDown ? "opacity-100" : "opacity-0",
            )}
          />

          {/* 커스텀 헤어라인 스크롤 트랙 + 계절색 썸 */}
          {metrics.isScrollable ? (
            <div
              aria-hidden="true"
              data-testid="notes-custom-scrollbar"
              className="bg-border-default/65 pointer-events-none absolute top-2 right-2.5 bottom-3 w-[2px] rounded-full"
            >
              <div
                data-testid="notes-custom-scrollbar-thumb"
                className="absolute inset-x-0 rounded-full transition-[top,height] duration-75"
                style={{
                  backgroundColor: seasonColor,
                  height: `${metrics.thumbHeightPct.toFixed(2)}%`,
                  top: `${metrics.thumbTopPct.toFixed(2)}%`,
                }}
              />
            </div>
          ) : null}
        </div>
      </div>

      {metrics.canScrollDown ? (
        <p
          data-testid="notes-scroll-hint"
          className="typo-caption text-text-tertiary mt-1.5 flex shrink-0 items-center gap-1 pl-1 text-[11px] select-none"
        >
          <ChevronDown className="size-3.5" aria-hidden="true" />
          <span>아래로 스크롤하여 더 읽기</span>
        </p>
      ) : null}
    </div>
  );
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
  const [lowResBookId, setLowResBookId] = useState<string | null>(null);

  if (!book) return null;

  const bookInfo = book.userBook.book;
  const seasonMeta = PASSPORT_SEASONS[book.stamp.season];
  const notesMd = (detailData?.notes_md ?? book.userBook.notes_md ?? "").trim();
  const plainDescription = stripHtmlTags(bookInfo.description);
  const isLowRes = lowResBookId === book.userBook.id;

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
    ? `${formatShortDate(book.userBook.start_date)} ~ ${formatShortDate(book.userBook.end_date)}`
    : `${formatShortDate(book.userBook.end_date)} 완독`;

  const handleOpenEdit = () => {
    onOpenChange(false);
    onOpenBookDetail(book.userBook.id);
  };

  const handleLowResDetected = (detected: boolean) => {
    setLowResBookId((prev) => {
      if (detected) return book.userBook.id;
      return prev === book.userBook.id ? null : prev;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-testid="seasonal-recap-modal"
        className="bg-bg-surface fixed inset-0 top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 p-0 shadow-none sm:max-w-none"
      >
        {/* 상단 에디토리얼 헤더 */}
        <header className="border-border-default grid shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b px-4 py-3 sm:px-6 md:px-[7vw] md:py-4">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="gap-1.5 justify-self-start"
          >
            <ArrowLeft className="size-4" />
            책장으로
          </Button>
          <span className="typo-label-sm text-text-secondary text-center font-semibold tracking-wide">
            {seasonLabel} 리캡
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="닫기"
            onClick={() => onOpenChange(false)}
            className="size-8 justify-self-end rounded-lg"
          >
            <X className="size-4" />
          </Button>
        </header>

        {/* Vasari 2단 본문 (전체 모달 스크롤 금지, 메모 박스만 내부 스크롤) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden px-5 py-4 sm:px-8 md:grid-cols-2 md:gap-[5vw] md:px-[7vw] md:py-9">
          {/* 좌측 컬럼 (모바일에서는 전체 1단) */}
          <div className="mx-auto flex h-full min-h-0 w-full max-w-[560px] flex-col gap-3.5 overflow-hidden md:mx-0 md:justify-center md:gap-5 md:justify-self-end">
            {/* 상단 메타 + 제목 (모바일 미니 표지 포함) */}
            <div className="flex shrink-0 items-start gap-3.5 md:block">
              <div className="border-border-default aspect-[2/3] w-20 shrink-0 overflow-hidden rounded-lg border shadow-md md:hidden">
                <BookCoverArtwork
                  book={book}
                  seasonColor={seasonColor}
                  highRes
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2 md:space-y-3">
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
                      {badge.label}
                    </span>
                  ))}
                </div>

                <DialogHeader className="gap-1.5 text-left">
                  <DialogTitle className="text-text-primary text-2xl! leading-[1.15]! font-semibold tracking-[-0.025em]! break-keep sm:text-4xl! lg:text-[42px]!">
                    {bookInfo.title}
                  </DialogTitle>
                  <DialogDescription className="typo-body-sm flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="text-text-primary/85 font-medium">
                      {bookInfo.author || "저자 미상"}
                    </span>
                    {bookInfo.publisher ? (
                      <span className="text-text-tertiary">
                        {bookInfo.publisher}
                      </span>
                    ) : null}
                    {book.pages > 0 ? (
                      <span className="text-text-tertiary tabular-nums">
                        {book.pages.toLocaleString()}p
                      </span>
                    ) : null}
                  </DialogDescription>
                </DialogHeader>
              </div>
            </div>

            {/* 여정 카드 */}
            <div className="bg-bg-base border-border-default flex shrink-0 items-center gap-3 rounded-2xl border p-3 md:gap-3.5 md:p-3.5">
              <div className="shrink-0">
                <PassportStampSvg stamp={book.stamp} size={56} />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="typo-label-md text-text-primary break-keep">
                  {journeySentence}
                </p>
                <p className="typo-caption flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span className="text-text-secondary tabular-nums">
                    {dateRangeText}
                  </span>
                  <span className="text-text-primary/85 tracking-tight">
                    {formatStars(book.userBook.rating)}
                  </span>
                </p>
              </div>
            </div>

            {/* 메모 전용 슬롯 (긴 메모일 때 오직 이 영역만 내부 스크롤) */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden md:flex-initial">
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
                <EditorialNotesScroll
                  notesMd={notesMd}
                  seasonColor={seasonColor}
                />
              ) : (
                <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col gap-3 overflow-y-auto [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  {plainDescription ? (
                    <div className="bg-bg-base border-border-default shrink-0 rounded-xl border px-3.5 py-3">
                      <span className="typo-caption text-text-tertiary mb-1 block font-semibold">
                        책 소개
                      </span>
                      <p className="typo-body-sm text-text-secondary line-clamp-3">
                        {plainDescription}
                      </p>
                    </div>
                  ) : null}

                  <div className="border-border-hover bg-bg-base/70 flex shrink-0 flex-col items-center gap-2.5 rounded-2xl border-[1.5px] border-dashed px-4 py-5 text-center">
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

            {/* 하단 고정 액션 버튼 */}
            {!isNotesLoading && notesMd ? (
              <div className="shrink-0 pt-2 md:pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleOpenEdit}
                >
                  독서 기록 수정하기
                </Button>
              </div>
            ) : null}
          </div>

          {/* 우측 컬럼 (데스크톱 대형 Vasari 포스터) */}
          <div className="hidden min-h-0 items-center justify-center overflow-hidden md:flex">
            <div
              data-testid={
                isLowRes ? "lowres-poster-frame" : "vasari-poster-frame"
              }
              className={cn(
                "flex items-center justify-center",
                isLowRes
                  ? "border-border-default h-full max-h-[min(72dvh,560px)] w-full max-w-[420px] rounded-2xl border p-8"
                  : "h-full max-h-[min(72dvh,560px)] max-w-full",
              )}
              style={
                isLowRes
                  ? {
                      background: `radial-gradient(circle at 50% 42%, color-mix(in srgb, ${seasonColor} 22%, var(--color-bg-base)) 0%, var(--color-bg-base) 78%)`,
                    }
                  : undefined
              }
            >
              <div
                className={cn(
                  "border-border-default aspect-[2/3] overflow-hidden rounded-xl border",
                  isLowRes
                    ? "w-full max-w-[260px] shadow-[0_24px_48px_-18px_rgba(0,0,0,0.42)]"
                    : "h-full w-auto max-w-full shadow-[0_28px_60px_-20px_rgba(0,0,0,0.42)] dark:shadow-[0_28px_64px_-16px_rgba(0,0,0,0.72)]",
                )}
              >
                <BookCoverArtwork
                  book={book}
                  seasonColor={seasonColor}
                  highRes
                  onLowResDetected={handleLowResDetected}
                />
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
