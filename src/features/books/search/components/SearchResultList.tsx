import { generateBookKey } from "../lib/merge";
import type { SearchBook } from "../lib/types";
import SearchResultRow from "./SearchResultRow";

interface SearchResultListProps {
  results: SearchBook[];
  onHover: (book: SearchBook) => void;
  onSelect: (book: SearchBook) => void;
}

export default function SearchResultList({
  results,
  onHover,
  onSelect,
}: SearchResultListProps) {
  return (
    <div>
      {results.map((book, index) => (
        <SearchResultRow
          key={`${generateBookKey(book)}-${book.source}-${index}`}
          book={book}
          onHover={() => onHover(book)}
          onSelect={() => onSelect(book)}
        />
      ))}
    </div>
  );
}
