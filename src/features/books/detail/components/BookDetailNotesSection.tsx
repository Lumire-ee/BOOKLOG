import { useEffect, useRef } from "react";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import {
  BookDetailFormFullRow,
  BookDetailFormRow,
} from "@/features/books/detail/components/BookDetailFormLayout";

type Props = {
  notes: string | null;
  onNotesChange: (value: string) => void;
  onNotesBlur?: () => void;
};

export default function BookDetailNotesSection({
  notes,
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
    <BookDetailFormRow>
      <BookDetailFormFullRow>
        <Separator className="mb-5" />
        <Label htmlFor="book-detail-notes" className="sr-only">
          독서 메모
        </Label>
        <Textarea
          id="book-detail-notes"
          name="notes"
          className="max-h-48 min-h-24 resize-none overflow-y-auto"
          value={notes ?? ""}
          placeholder="읽으면서 남기고 싶은 메모를 작성해보세요."
          onFocus={handleFocus}
          onChange={(e) => onNotesChange(e.target.value)}
          onBlur={onNotesBlur}
        />
      </BookDetailFormFullRow>
    </BookDetailFormRow>
  );
}
