import { Button } from "@/components/ui/button";
import {
  BookDetailFormContent,
  BookDetailFormRow,
} from "@/features/books/detail/components/BookDetailFormLayout";
import type { EditableUserBookFields } from "@/features/books/detail/lib/types";
import { cn } from "@/lib/utils";
import { Star } from "lucide-react";

type Props = {
  rating: EditableUserBookFields["rating"];
  onRatingToggle: (value: number) => void;
  className?: string;
};

export default function BookDetailRatingSection({
  rating,
  onRatingToggle,
  className,
}: Props) {
  return (
    <BookDetailFormRow className={cn(className)}>
      <span
        id="rating-label"
        className="typo-label-sm text-text-secondary inline-flex items-center gap-1.5"
      >
        <Star className="size-3.5" aria-hidden="true" />
        평점
      </span>
      <BookDetailFormContent
        id="rating"
        role="group"
        aria-labelledby="rating-label"
        className="flex h-10 items-center gap-1 pl-1"
      >
        {Array.from({ length: 5 }, (_, i) => {
          const value = i + 1;
          const active = rating !== null && rating >= value;

          return (
            <Button
              key={value}
              type="button"
              variant="iconGhost"
              size="icon-sm"
              className="size-10 sm:size-9"
              aria-label={`${value}점`}
              aria-pressed={rating === value}
              onClick={() => onRatingToggle(value)}
            >
              <Star
                aria-hidden="true"
                className={`h-5 w-5 transition-colors duration-150 ${
                  active
                    ? "fill-accent-yellow text-accent-yellow"
                    : "text-text-tertiary"
                }`}
              />
            </Button>
          );
        })}
      </BookDetailFormContent>
    </BookDetailFormRow>
  );
}
