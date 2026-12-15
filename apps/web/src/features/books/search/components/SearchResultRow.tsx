import type { SearchBook } from "../lib/types";
import { Button } from "@/components/ui/button";
import BookListRow from "@/features/books/components/BookListRow";
import { BookPlus } from "lucide-react";

interface SearchResultRowProps {
  book: SearchBook;
  isActive?: boolean;
  isPriority?: boolean;
  onHover: () => void;
  onSelect: () => void;
}

export default function SearchResultRow({
  book,
  isActive = false,
  isPriority = false,
  onHover,
  onSelect,
}: SearchResultRowProps) {
  return (
    <BookListRow
      thumbnail={book.image}
      directThumbnail
      imageLoading="eager"
      imageFetchPriority={isPriority ? "high" : "auto"}
      title={book.title}
      author={
        book.publisher ? `${book.author} · ${book.publisher}` : book.author
      }
      onHover={onHover}
      onClick={onHover}
      className={
        isActive
          ? "bg-bg-surface-active ring-accent-indigo/35 rounded-lg ring-1"
          : undefined
      }
      right={
        <Button
          type="button"
          variant="iconGhost"
          size="sm"
          aria-label={`${book.title} 추가`}
          onClick={(event) => {
            event.stopPropagation();
            onSelect();
          }}
        >
          {/* TODO(Optional): Row에 이벤트 추가 시, 이벤트 버블링 방지 필요 */}
          {/* TODO: shadcn tooltip 추가, border 추가 */}
          <BookPlus />
        </Button>
      }
    />
  );
}
