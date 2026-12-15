import { Button } from "@/components/ui/button";
import { Check, Slash } from "lucide-react";

type ReadingQuickActionsProps = {
  bookTitle: string;
  disabled: boolean;
  onComplete: () => void;
  onQuit: () => void;
};

export default function ReadingQuickActions({
  bookTitle,
  disabled,
  onComplete,
  onQuit,
}: ReadingQuickActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="hover:bg-bg-surface-active hover:border-border-interactive bg-transparent shadow-none"
        data-quick-action="true"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          onComplete();
        }}
      >
        <Check className="size-3.5" aria-hidden="true" />
        완독
        <span className="sr-only"> ({bookTitle})</span>
      </Button>

      <Button
        type="button"
        size="sm"
        variant="outline"
        className="hover:bg-bg-surface-active hover:border-border-interactive bg-transparent shadow-none"
        data-quick-action="true"
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          onQuit();
        }}
      >
        <Slash className="size-3.5" aria-hidden="true" />
        중단
        <span className="sr-only"> ({bookTitle})</span>
      </Button>
    </div>
  );
}
