import type { BookStatus, UserBookWithInfo } from "@/shared/types/db";
import { formatAuthor } from "@/shared/utils/formatAuthor";

export type LibraryStatusFilter = "all" | Exclude<BookStatus, "reading">;
export type LibraryDatePeriod = "all" | "7d" | "30d" | "this_year";
export type LibrarySortOrder =
  "newest" | "oldest" | "rating_desc" | "rating_asc" | "title_asc";

export type LibraryFilterState = {
  status: LibraryStatusFilter;
  period: LibraryDatePeriod;
  sort: LibrarySortOrder;
  keyword: string;
};

export const INITIAL_LIBRARY_FILTER: LibraryFilterState = {
  status: "all",
  period: "all",
  sort: "newest",
  keyword: "",
};

const DAY_MS = 24 * 60 * 60 * 1000;
const TITLE_NATURAL_COLLATOR = new Intl.Collator("ko", {
  numeric: true,
  sensitivity: "base",
});

export function compareBookTitlesNatural(
  a: UserBookWithInfo,
  b: UserBookWithInfo,
): number {
  const diff = TITLE_NATURAL_COLLATOR.compare(
    a.book.title ?? "",
    b.book.title ?? "",
  );
  if (diff !== 0) return diff;
  const timeA = new Date(a.created_at).getTime() || 0;
  const timeB = new Date(b.created_at).getTime() || 0;
  return timeB - timeA;
}

export function sortBooksByTitleNatural(
  items: ReadonlyArray<UserBookWithInfo>,
): UserBookWithInfo[] {
  return [...items].sort(compareBookTitlesNatural);
}

function normalizeSearchToken(value: string): string {
  return value.toLowerCase().replace(/\s+/g, "");
}

function matchesDatePeriod(
  createdAt: string,
  period: LibraryDatePeriod,
  nowMs: number,
  currentYear: number,
): boolean {
  if (period === "all") return true;

  const time = new Date(createdAt).getTime();
  if (!Number.isFinite(time)) return false;

  if (period === "7d") {
    return nowMs - time <= 7 * DAY_MS;
  }
  if (period === "30d") {
    return nowMs - time <= 30 * DAY_MS;
  }
  if (period === "this_year") {
    return new Date(time).getFullYear() === currentYear;
  }

  return true;
}

function matchesKeyword(
  item: UserBookWithInfo,
  compactKeyword: string,
): boolean {
  if (!compactKeyword) return true;

  const title = normalizeSearchToken(item.book.title ?? "");
  if (title.includes(compactKeyword)) return true;

  const author = normalizeSearchToken(formatAuthor(item.book.author));
  return author.includes(compactKeyword);
}

/**
 * 상태 필터를 제외한 조건(등록 기간 + 빠른 검색)으로 먼저 필터링합니다.
 * 상태 칩의 건수 배지를 현재 검색/기간 맥락에 맞게 표시하기 위해 사용합니다.
 */
export function filterByPeriodAndKeyword(
  items: ReadonlyArray<UserBookWithInfo>,
  period: LibraryDatePeriod,
  keyword: string,
): UserBookWithInfo[] {
  const compactKeyword = normalizeSearchToken(keyword.trim());
  const nowMs = Date.now();
  const currentYear = new Date(nowMs).getFullYear();

  return items.filter(
    (item) =>
      matchesDatePeriod(item.created_at, period, nowMs, currentYear) &&
      matchesKeyword(item, compactKeyword),
  );
}

export function countLibraryBooksByStatus(
  items: ReadonlyArray<UserBookWithInfo>,
): Record<LibraryStatusFilter, number> {
  const counts: Record<LibraryStatusFilter, number> = {
    all: items.length,
    to_read: 0,
    completed: 0,
    quit: 0,
  };

  for (const item of items) {
    if (
      item.status === "to_read" ||
      item.status === "completed" ||
      item.status === "quit"
    ) {
      counts[item.status] += 1;
    }
  }

  return counts;
}

export function filterAndSortLibraryBooks(
  items: ReadonlyArray<UserBookWithInfo>,
  filter: LibraryFilterState,
): UserBookWithInfo[] {
  const base = filterByPeriodAndKeyword(items, filter.period, filter.keyword);
  const filtered =
    filter.status === "all"
      ? base
      : base.filter((item) => item.status === filter.status);

  return [...filtered].sort((a, b) => {
    if (filter.sort === "title_asc") {
      return compareBookTitlesNatural(a, b);
    }

    const timeA = new Date(a.created_at).getTime() || 0;
    const timeB = new Date(b.created_at).getTime() || 0;

    if (filter.sort === "rating_desc" || filter.sort === "rating_asc") {
      const hasRatingA = a.rating !== null;
      const hasRatingB = b.rating !== null;
      if (hasRatingA !== hasRatingB) {
        return hasRatingA ? -1 : 1;
      }
      if (hasRatingA && hasRatingB && a.rating !== b.rating) {
        return filter.sort === "rating_desc"
          ? b.rating! - a.rating!
          : a.rating! - b.rating!;
      }
      return timeB - timeA;
    }

    return filter.sort === "newest" ? timeB - timeA : timeA - timeB;
  });
}

export function hasActiveLibraryFilter(filter: LibraryFilterState): boolean {
  return (
    filter.status !== "all" ||
    filter.period !== "all" ||
    filter.sort !== "newest" ||
    filter.keyword.trim().length > 0
  );
}
