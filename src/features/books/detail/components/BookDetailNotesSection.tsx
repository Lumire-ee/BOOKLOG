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
          onChange={(e) => onNotesChange(e.target.value)}
          onBlur={onNotesBlur}
        />
      </BookDetailFormFullRow>
    </BookDetailFormRow>
  );
}
