import { useEffect, useRef } from "react";
import { FileText } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Props = {
  notes: string | null;
  isExpanded?: boolean;
  isLoading?: boolean;
  onNotesChange: (value: string) => void;
  onNotesBlur?: () => void;
};

export default function BookDetailNotesSection({
  notes,
  isExpanded = false,
  isLoading = false,
  onNotesChange,
  onNotesBlur,
}: Props) {
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  function handleFocus(e: React.FocusEvent<HTMLTextAreaElement>) {
    if (!window.matchMedia("(pointer: coarse)").matches) return;

    const target = e.currentTarget;
    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }

    scrollTimerRef.current = window.setTimeout(() => {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      scrollTimerRef.current = null;
    }, 300);
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col pt-1">
      <Separator className="mb-3.5" />
      <div className="mb-2 flex items-center justify-between gap-2">
        <Label
          htmlFor="book-detail-notes"
          className="typo-label-md text-text-primary inline-flex items-center gap-1.5 font-medium"
        >
          <FileText
            className="text-text-secondary size-3.5"
            aria-hidden="true"
          />
          독서 메모
        </Label>
      </div>
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="독서 메모 불러오는 중"
          className={cn(
            "border-border-default flex flex-1 flex-col gap-2.5 rounded-md border p-3",
            isExpanded ? "min-h-72 sm:min-h-80" : "min-h-44 sm:min-h-52",
          )}
        >
          <Skeleton className="h-4 w-3/4 rounded" />
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-2/3 rounded" />
        </div>
      ) : (
        <Textarea
          id="book-detail-notes"
          name="notes"
          className={cn(
            "text-text-body flex-1 resize-y overflow-y-auto leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            isExpanded ? "min-h-72 sm:min-h-80" : "min-h-44 sm:min-h-52",
          )}
          value={notes ?? ""}
          placeholder="읽으면서 남기고 싶은 메모를 작성해보세요."
          onFocus={handleFocus}
          onChange={(e) => onNotesChange(e.target.value)}
          onBlur={onNotesBlur}
        />
      )}
    </div>
  );
}
