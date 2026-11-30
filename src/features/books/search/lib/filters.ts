import type { SearchBook } from "./types";

const ENGLISH_EDITION_REGEX = /(영문판|영어판|english\s*edition|\benglish\b)/i;

export function filterLowQuality(
  books: ReadonlyArray<SearchBook>,
): SearchBook[] {
  return books.filter(
    (book) =>
      Boolean(book.title?.trim()) &&
      Boolean(
        book.author?.trim() ||
        book.publisher?.trim() ||
        book.isbn?.trim(),
      ),
  );
}

export function filterForeignEditions(
  books: ReadonlyArray<SearchBook>,
  query: string,
  includeVariants?: boolean,
): SearchBook[] {
  if (includeVariants) return [...books];

  const hasKoreanInQuery = /[가-힣]/.test(query);
  if (!hasKoreanInQuery) return [...books];

  return books.filter((book) => {
    const title = book.title || "";
    return !ENGLISH_EDITION_REGEX.test(title);
  });
}
