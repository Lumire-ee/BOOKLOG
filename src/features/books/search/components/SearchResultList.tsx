import { generateBookKey } from "../lib/merge";
import type { SearchBook } from "../lib/types";
import SearchResultRow from "./SearchResultRow";

interface SearchResultListProps {
  results: SearchBook[];
  activeBook: SearchBook | null;
  onHover: (book: SearchBook) => void;
  onSelect: (book: SearchBook) => void;
}

export default function SearchResultList({
  results,
  activeBook,
  onHover,
  onSelect,
}: SearchResultListProps) {
  return (
    <div className="space-y-0.5 p-0.5">
      {results.map((book, index) => (
        <SearchResultRow
          key={`${generateBookKey(book)}-${book.source}-${index}`}
          book={book}
          isActive={activeBook === book}
          isPriority={index < 2}
          onHover={() => onHover(book)}
          onSelect={() => onSelect(book)}
        />
      ))}
    </div>
  );
}
