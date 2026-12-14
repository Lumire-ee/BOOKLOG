import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GUEST_BOOK_LIMIT } from "@/features/guest/lib/guestStorage";
import { cn } from "@/lib/utils";

type GuestModeBannerProps = {
  bookCount: number;
  className?: string;
};

export default function GuestModeBanner({
  bookCount,
  className,
}: GuestModeBannerProps) {
  const isLimitReached = bookCount >= GUEST_BOOK_LIMIT;

  return (
    <section
      aria-label="체험 모드 안내"
      className={cn(
        "border-border-default bg-bg-surface flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5",
        isLimitReached && "border-accent-indigo/40",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
        <span
          aria-hidden="true"
          className="bg-accent-indigo/12 text-accent-indigo-text mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full sm:mt-0"
        >
          <Sparkles className="size-3.5" />
        </span>

        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="typo-label-sm text-text-primary font-semibold">
              체험 모드
            </span>
            <span
              className={cn(
                "typo-caption tabular-nums",
                isLimitReached
                  ? "text-accent-indigo-text font-semibold"
                  : "text-text-secondary",
              )}
            >
              {bookCount} / {GUEST_BOOK_LIMIT}권 등록됨
            </span>
          </div>
          <p className="typo-caption text-text-secondary break-keep">
            {isLimitReached
              ? `무료 체험 한도(${GUEST_BOOK_LIMIT}권)에 도달했어요. 로그인하면 기록을 이어서 무제한 저장할 수 있어요.`
              : "이 기기에 임시 저장 중이에요. 회원가입·로그인하면 체험 기록이 계정에 자동 저장됩니다."}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
        <Button asChild variant="ghost" size="sm">
          <Link to="/signup">회원가입</Link>
        </Button>
        <Button
          asChild
          variant={isLimitReached ? "default" : "outline"}
          size="sm"
        >
          <Link to="/login">로그인</Link>
        </Button>
      </div>
    </section>
  );
}
