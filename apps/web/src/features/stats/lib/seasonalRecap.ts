import {
  PASSPORT_GENRE_STAMPS,
  PASSPORT_SEASONS,
  computePassportData,
  resolveStampGenreKey,
  type ActiveSeason,
  type PassportGenreKey,
  type PassportStamp,
  type StampBadge,
} from "@/features/stats/lib/passport";
import type { UserBookWithInfo } from "@/shared/types/db";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const SEASON_KEY_PATTERN = /^(\d{4})-(spring|summer|autumn|winter)$/;
const BANNER_MONTHS = new Set([3, 6, 9, 12]);

const SEASON_ORDER: Record<ActiveSeason, number> = {
  spring: 0,
  summer: 1,
  autumn: 2,
  winter: 3,
};

const KST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export type SeasonRecapKey = `${number}-${ActiveSeason}`;

export type SeasonalRecapBook = {
  userBook: UserBookWithInfo;
  stamp: PassportStamp;
  pages: number;
  stayDays: number | null;
  spineWidthPx: number;
  spineToneIndex: number;
  genreKey: PassportGenreKey;
  genreLabel: string;
  badges: StampBadge[];
};

export type SeasonalRecapBucket = {
  key: SeasonRecapKey;
  year: number;
  season: ActiveSeason;
  label: string;
  rangeLabel: string;
  isCurrent: boolean;
  books: SeasonalRecapBook[];
  totalPages: number;
  averageRating: number | null;
  topGenre: string | null;
};

export type ActiveRecapBannerInfo = {
  seasonKey: SeasonRecapKey;
  label: string;
  season: ActiveSeason;
  bookCount: number;
  totalPages: number;
  averageRating: number | null;
};

export type SeasonalRecapData = {
  bucketsByKey: Record<SeasonRecapKey, SeasonalRecapBucket>;
  availableYears: number[];
  currentSeasonKey: SeasonRecapKey;
  previousSeasonKey: SeasonRecapKey;
  latestNonEmptyKey: SeasonRecapKey | null;
  defaultSeasonKey: SeasonRecapKey;
  getBucket: (year: number, season: ActiveSeason) => SeasonalRecapBucket;
};

type SeasonBucketRef = {
  year: number;
  season: ActiveSeason;
  key: SeasonRecapKey;
};

function getKstDateParts(now: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = KST_DATE_FORMATTER.formatToParts(now);
  let year = 1970;
  let month = 1;
  let day = 1;

  for (const part of parts) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
  }

  return { year, month, day };
}

function parseDateOnly(
  dateStr: string | null,
): { year: number; month: number; day: number } | null {
  if (!dateStr) return null;
  const match = DATE_ONLY_PATTERN.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function seasonBucketFromYearMonth(
  year: number,
  month: number,
): SeasonBucketRef {
  if (month >= 3 && month <= 5) {
    return { year, season: "spring", key: `${year}-spring` };
  }
  if (month >= 6 && month <= 8) {
    return { year, season: "summer", key: `${year}-summer` };
  }
  if (month >= 9 && month <= 11) {
    return { year, season: "autumn", key: `${year}-autumn` };
  }
  if (month === 12) {
    return { year, season: "winter", key: `${year}-winter` };
  }
  const winterYear = year - 1;
  return { year: winterYear, season: "winter", key: `${winterYear}-winter` };
}

function formatSeasonLabel(year: number, season: ActiveSeason): string {
  return `${year} ${PASSPORT_SEASONS[season].label}`;
}

function formatSeasonRangeLabel(year: number, season: ActiveSeason): string {
  switch (season) {
    case "spring":
      return `${year}.03 – ${year}.05`;
    case "summer":
      return `${year}.06 – ${year}.08`;
    case "autumn":
      return `${year}.09 – ${year}.11`;
    case "winter":
      return `${year}.12 – ${year + 1}.02`;
  }
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createEmptyBucket(
  year: number,
  season: ActiveSeason,
  currentSeasonKey: SeasonRecapKey,
): SeasonalRecapBucket {
  const key: SeasonRecapKey = `${year}-${season}`;
  return {
    key,
    year,
    season,
    label: formatSeasonLabel(year, season),
    rangeLabel: formatSeasonRangeLabel(year, season),
    isCurrent: key === currentSeasonKey,
    books: [],
    totalPages: 0,
    averageRating: null,
    topGenre: null,
  };
}

function resolveTopGenre(books: SeasonalRecapBook[]): string | null {
  if (books.length === 0) return null;

  const counts = new Map<string, number>();
  const nonOtherCounts = new Map<string, number>();

  for (const book of books) {
    counts.set(book.genreLabel, (counts.get(book.genreLabel) ?? 0) + 1);
    if (book.genreKey !== "other") {
      nonOtherCounts.set(
        book.genreLabel,
        (nonOtherCounts.get(book.genreLabel) ?? 0) + 1,
      );
    }
  }

  const targetMap = nonOtherCounts.size > 0 ? nonOtherCounts : counts;
  let topLabel: string | null = null;
  let topCount = -1;

  for (const [label, count] of targetMap.entries()) {
    if (count > topCount) {
      topCount = count;
      topLabel = label;
    }
  }

  return topLabel;
}

export function getSeasonBucketForDate(
  dateStr: string | null,
): SeasonBucketRef | null {
  const parsed = parseDateOnly(dateStr);
  if (!parsed) return null;
  return seasonBucketFromYearMonth(parsed.year, parsed.month);
}

export function getCurrentSeasonBucket(
  now: Date = new Date(),
): SeasonBucketRef {
  const { year, month } = getKstDateParts(now);
  return seasonBucketFromYearMonth(year, month);
}

export function getPreviousSeasonBucket(
  now: Date = new Date(),
): SeasonBucketRef {
  const current = getCurrentSeasonBucket(now);
  switch (current.season) {
    case "spring": {
      const prevYear = current.year - 1;
      return { year: prevYear, season: "winter", key: `${prevYear}-winter` };
    }
    case "summer":
      return {
        year: current.year,
        season: "spring",
        key: `${current.year}-spring`,
      };
    case "autumn":
      return {
        year: current.year,
        season: "summer",
        key: `${current.year}-summer`,
      };
    case "winter":
      return {
        year: current.year,
        season: "autumn",
        key: `${current.year}-autumn`,
      };
  }
}

export function parseSeasonRecapKey(
  raw: string | null,
): SeasonBucketRef | null {
  if (!raw) return null;
  const match = SEASON_KEY_PATTERN.exec(raw.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const season = match[2] as ActiveSeason;
  if (!Number.isInteger(year) || year < 1900 || year > 2999) return null;

  return { year, season, key: `${year}-${season}` };
}

export function resolveSpineWidthPx(pages: number): number {
  if (!Number.isFinite(pages) || pages <= 0) return 46;
  if (pages <= 180) return 36;
  if (pages <= 350) return 46;
  if (pages <= 550) return 56;
  return 64;
}

export function computeSeasonalRecapData(
  userBooks: UserBookWithInfo[],
  now: Date = new Date(),
): SeasonalRecapData {
  const current = getCurrentSeasonBucket(now);
  const previous = getPreviousSeasonBucket(now);

  const passport = computePassportData(userBooks, "all");
  const stampByBookId = new Map<string, PassportStamp>();
  for (const stamp of passport.stamps) {
    stampByBookId.set(stamp.userBookId, stamp);
  }

  const grouped = new Map<
    SeasonRecapKey,
    { year: number; season: ActiveSeason; items: UserBookWithInfo[] }
  >();

  for (const item of userBooks) {
    if (item.status !== "completed") continue;
    const bucketRef = getSeasonBucketForDate(item.end_date);
    if (!bucketRef) continue;

    const existing = grouped.get(bucketRef.key);
    if (existing) {
      existing.items.push(item);
    } else {
      grouped.set(bucketRef.key, {
        year: bucketRef.year,
        season: bucketRef.season,
        items: [item],
      });
    }
  }

  const bucketsByKey: Record<SeasonRecapKey, SeasonalRecapBucket> = {};
  const yearSet = new Set<number>([current.year]);

  for (const [key, group] of grouped.entries()) {
    yearSet.add(group.year);

    const sortedItems = [...group.items].sort((a, b) => {
      const dateCmp = (a.end_date as string).localeCompare(
        b.end_date as string,
      );
      if (dateCmp !== 0) return dateCmp;

      const titleCmp = a.book.title.localeCompare(b.book.title, "ko", {
        numeric: true,
      });
      if (titleCmp !== 0) return titleCmp;

      return a.id.localeCompare(b.id);
    });

    let totalPages = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    const books: SeasonalRecapBook[] = [];
    for (const userBook of sortedItems) {
      const stamp = stampByBookId.get(userBook.id);
      if (!stamp) continue;

      const genreKey = stamp.genreKey ?? resolveStampGenreKey(userBook.book);
      const genreLabel = PASSPORT_GENRE_STAMPS[genreKey].label;
      const pages = stamp.pages;

      totalPages += pages;
      if (
        userBook.rating !== null &&
        userBook.rating >= 1 &&
        userBook.rating <= 5
      ) {
        ratingSum += userBook.rating;
        ratingCount += 1;
      }

      books.push({
        userBook,
        stamp,
        pages,
        stayDays: stamp.stayDays,
        spineWidthPx: resolveSpineWidthPx(pages),
        spineToneIndex: hashString(userBook.id) % 5,
        genreKey,
        genreLabel,
        badges: stamp.badges,
      });
    }

    if (books.length === 0) continue;

    bucketsByKey[key] = {
      key,
      year: group.year,
      season: group.season,
      label: formatSeasonLabel(group.year, group.season),
      rangeLabel: formatSeasonRangeLabel(group.year, group.season),
      isCurrent: key === current.key,
      books,
      totalPages,
      averageRating: ratingCount > 0 ? ratingSum / ratingCount : null,
      topGenre: resolveTopGenre(books),
    };
  }

  const nonEmptyBuckets = Object.values(bucketsByKey).sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    return SEASON_ORDER[b.season] - SEASON_ORDER[a.season];
  });

  const latestNonEmptyKey = nonEmptyBuckets[0]?.key ?? null;
  const availableYears = [...yearSet].sort((a, b) => b - a);

  const hasPrevious = (bucketsByKey[previous.key]?.books.length ?? 0) >= 1;
  const hasCurrent = (bucketsByKey[current.key]?.books.length ?? 0) >= 1;

  const defaultSeasonKey: SeasonRecapKey = hasPrevious
    ? previous.key
    : hasCurrent
      ? current.key
      : (latestNonEmptyKey ?? current.key);

  const getBucket = (
    year: number,
    season: ActiveSeason,
  ): SeasonalRecapBucket => {
    const key: SeasonRecapKey = `${year}-${season}`;
    return bucketsByKey[key] ?? createEmptyBucket(year, season, current.key);
  };

  return {
    bucketsByKey,
    availableYears,
    currentSeasonKey: current.key,
    previousSeasonKey: previous.key,
    latestNonEmptyKey,
    defaultSeasonKey,
    getBucket,
  };
}

export function getActiveRecapBannerInfo(
  userBooks: UserBookWithInfo[],
  now: Date = new Date(),
): ActiveRecapBannerInfo | null {
  const { month, day } = getKstDateParts(now);
  if (!BANNER_MONTHS.has(month) || day < 1 || day > 14) {
    return null;
  }

  const recap = computeSeasonalRecapData(userBooks, now);
  const prevBucket = recap.bucketsByKey[recap.previousSeasonKey];
  if (!prevBucket || prevBucket.books.length === 0) {
    return null;
  }

  return {
    seasonKey: prevBucket.key,
    label: prevBucket.label,
    season: prevBucket.season,
    bookCount: prevBucket.books.length,
    totalPages: prevBucket.totalPages,
    averageRating: prevBucket.averageRating,
  };
}
