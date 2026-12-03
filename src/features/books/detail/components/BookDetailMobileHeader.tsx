import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ChevronLeft, Trash2 } from "lucide-react";

interface BookDetailMobileHeaderProps {
  onBack: () => void;
  onDelete?: () => void;
  isDeleting?: boolean;
  title?: string;
  className?: string;
}

/**
 * 단일 책임 원칙(SRP): 모바일 전체화면 페이지 상단의 뒤로가기 네비게이션 헤더 렌더링을 전담합니다.
 */
export default function BookDetailMobileHeader({
  onBack,
  onDelete,
  isDeleting = false,
  title = "책 상세 정보",
  className,
}: BookDetailMobileHeaderProps) {
  return (
    <header
      className={cn(
        "border-border-default bg-bg-elevated/95 sticky top-0 z-20 flex min-h-14 w-full items-center justify-between border-b px-2 pt-[env(safe-area-inset-top)] backdrop-blur-md",
        className,
      )}
    >
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="iconGhost"
          size="icon-lg"
          onClick={onBack}
          aria-label="뒤로 가기"
          className="size-10 rounded-full"
        >
          <ChevronLeft
            className="text-text-primary size-6"
            aria-hidden="true"
          />
        </Button>
        <span className="typo-heading-sm text-text-primary" aria-hidden="true">
          {title}
        </span>
      </div>

      {onDelete ? (
        <Button
          type="button"
          variant="iconGhost"
          size="icon-lg"
          onClick={onDelete}
          disabled={isDeleting}
          aria-label="도서 삭제"
          title="도서 삭제"
          data-slot="dialog-delete-mobile"
          className="text-text-secondary hover:bg-bg-surface-hover hover:text-accent-red size-10 rounded-full transition-colors"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
    </header>
  );
}
