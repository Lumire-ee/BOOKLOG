import {
  KDC_GENRES,
  inferFallbackGenreFromTitle,
  normalizeKdcMajorCode,
} from "@/shared/constants/kdcGenres";
import type { UserBookWithInfo } from "@/shared/types/db";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export type PassportSeason =
  "spring" | "summer" | "autumn" | "winter" | "timeless";

export type ActiveSeason = "spring" | "summer" | "autumn" | "winter";

export type SeasonMeta = {
  key: PassportSeason;
  label: string;
  en: string;
  shape: "arch" | "circle" | "hex" | "stamp" | "rect";
  color: string;
};

export const PASSPORT_SEASONS: Record<PassportSeason, SeasonMeta> = {
  spring: {
    key: "spring",
    label: "봄",
    en: "SPRING",
    shape: "arch",
    color: "#4e7c63",
  },
  summer: {
    key: "summer",
    label: "여름",
    en: "SUMMER",
    shape: "circle",
    color: "#4c6f91",
  },
  autumn: {
    key: "autumn",
    label: "가을",
    en: "AUTUMN",
    shape: "hex",
    color: "#b0724c",
  },
  winter: {
    key: "winter",
    label: "겨울",
    en: "WINTER",
    shape: "stamp",
    color: "#746ad6",
  },
  timeless: {
    key: "timeless",
    label: "날짜 미상",
    en: "TIMELESS",
    shape: "rect",
    color: "#78756e",
  },
};

export type PassportGenreKey =
  "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "other";

export type PassportStampShape =
  | "circle"
  | "hex"
  | "stamp"
  | "rect"
  | "arch"
  | "octagon"
  | "scallop"
  | "diamond"
  | "pill"
  | "shield";

export type PassportGenreSymbol =
  | "book"
  | "hourglass"
  | "atom"
  | "scale"
  | "compass"
  | "gear"
  | "music"
  | "sun"
  | "feather"
  | "layers"
  | "bookmark";

export type PassportGenreStampMeta = {
  key: PassportGenreKey;
  label: string;
  shape: PassportStampShape;
  symbol: PassportGenreSymbol;
};

export const PASSPORT_GENRE_STAMPS: Record<
  PassportGenreKey,
  PassportGenreStampMeta
> = {
  "0": { key: "0", label: "총류", shape: "shield", symbol: "layers" },
  "1": { key: "1", label: "철학", shape: "hex", symbol: "hourglass" },
  "2": { key: "2", label: "종교", shape: "diamond", symbol: "sun" },
  "3": { key: "3", label: "사회과학", shape: "rect", symbol: "scale" },
  "4": { key: "4", label: "자연과학", shape: "stamp", symbol: "atom" },
  "5": { key: "5", label: "기술과학", shape: "octagon", symbol: "gear" },
  "6": { key: "6", label: "예술", shape: "scallop", symbol: "music" },
  "7": { key: "7", label: "언어", shape: "pill", symbol: "feather" },
  "8": { key: "8", label: "문학", shape: "circle", symbol: "book" },
  "9": { key: "9", label: "역사", shape: "arch", symbol: "compass" },
  other: { key: "other", label: "기타", shape: "rect", symbol: "bookmark" },
};

export type StampBadge = {
  code: "LONG" | "EXP" | "BEST";
  short: string;
  label: string;
};

export type PassportStamp = {
  userBookId: string;
  title: string;
  author: string;
  season: PassportSeason;
  completedDate: string | null;
  stayDays: number | null;
  pages: number;
  rating: number | null;
  folderId: string | null;
  genre: string | null;
  genreKey: PassportGenreKey;
  badges: StampBadge[];
  rotationDeg: number;
};

export type InFlightBook = {
  userBookId: string;
  title: string;
  author: string;
  currentPage: number;
  totalPages: number | null;
  progressPercent: number | null;
  remainingPages: number | null;
};

export type PassportTier = {
  name: string;
  minCompleted: number;
  nextTierName: string | null;
  remainingToNext: number;
};

export type VisaTierLevel = 0 | 1 | 2 | 3 | 4;
export type VisaTierLabel =
  "미달성" | "Tier I" | "Tier II" | "Tier III" | "Tier IV";

export type PassportVisaId =
  | "total_books"
  | "mileage"
  | "long_haul"
  | "express"
  | "monthly_streak"
  | "best_month"
  | "careful_log"
  | "horizon";

export type PassportVisa = {
  id: PassportVisaId;
  name: string;
  current: number;
  goal: number;
  nextGoal: number | null;
  tiers: readonly [number, number, number, number];
  tierLevel: VisaTierLevel;
  tierLabel: VisaTierLabel;
  isMaxTier: boolean;
  masterTitle: string;
  maxGoal: number;
  overflowAmount: number;
  unit: string;
  unlocked: boolean;
  progressPercent: number;
  conditionText: string;
};

export type PassportData = {
  availableYears: number[];
  stamps: PassportStamp[];
  inFlightBooks: InFlightBook[];
  seasonCounts: Record<ActiveSeason, number>;
  totalCompletedCount: number;
  totalDistanceKm: number;
  tier: PassportTier;
  visas: PassportVisa[];
  unlockedVisaCount: number;
  masteredVisaIds: PassportVisaId[];
  masteredVisaCount: number;
};

type ParsedDateParts = {
  year: number;
  month: number;
  day: number;
  date: Date;
};

const TIER_DEFINITIONS: ReadonlyArray<{ name: string; minCompleted: number }> =
  [
    { name: "초보 여행자", minCompleted: 0 },
    { name: "주말 탐험가", minCompleted: 3 },
    { name: "대륙 횡단자", minCompleted: 10 },
    { name: "세계 일주자", minCompleted: 25 },
    { name: "전설의 항해사", minCompleted: 50 },
  ];

function parseDateOnly(dateStr: string | null): ParsedDateParts | null {
  if (!dateStr) return null;
  const match = DATE_ONLY_PATTERN.exec(dateStr.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const date = new Date(year, month - 1, day);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day, date };
}

function seasonFromMonth(month: number): ActiveSeason {
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

export function getSeasonFromDate(dateStr: string | null): PassportSeason {
  const parsed = parseDateOnly(dateStr);
  if (!parsed) return "timeless";
  return seasonFromMonth(parsed.month);
}

export function getCurrentSeason(now: Date = new Date()): ActiveSeason {
  return seasonFromMonth(now.getMonth() + 1);
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function computeRotationDeg(userBookId: string): number {
  const hash = hashString(userBookId);
  return (hash % 13) - 6;
}

function resolveBookPages(item: UserBookWithInfo): number {
  const raw =
    item.page_count_override ?? item.book.page_count ?? item.current_page ?? 0;
  return Math.max(0, raw);
}

function computeStayDays(
  startDateStr: string | null,
  endDateStr: string | null,
): number | null {
  const start = parseDateOnly(startDateStr);
  const end = parseDateOnly(endDateStr);
  if (!start || !end) return null;
  if (end.date < start.date) return null;

  const diffDays = Math.floor(
    (end.date.getTime() - start.date.getTime()) / MS_PER_DAY,
  );
  return diffDays + 1;
}

function buildStampBadges(
  pages: number,
  stayDays: number | null,
  rating: number | null,
): StampBadge[] {
  const badges: StampBadge[] = [];

  if (pages >= 500) {
    badges.push({
      code: "LONG",
      short: "LONG",
      label: "500p+ 장거리",
    });
  }

  if (stayDays !== null && stayDays <= 3) {
    badges.push({
      code: "EXP",
      short: "EXP",
      label: "3일 이내 직항",
    });
  }

  if (rating === 5) {
    badges.push({
      code: "BEST",
      short: "★5",
      label: "인생책 ★5",
    });
  }

  return badges;
}

function resolveGenre(item: UserBookWithInfo): string | null {
  const genre = item.book.genre?.trim();
  if (genre) return genre;

  const kdc = item.book.kdc_code?.trim();
  if (kdc) return kdc;

  return null;
}

export function resolveStampGenreKey(book: {
  kdc_code?: string | null;
  genre?: string | null;
  title?: string | null;
}): PassportGenreKey {
  const majorCode = normalizeKdcMajorCode(book.kdc_code);
  if (majorCode) return majorCode;

  const genreText = book.genre?.trim();
  if (genreText) {
    const exactMatch = KDC_GENRES.find((item) => item.label === genreText);
    if (exactMatch) return exactMatch.code;

    const partialMatch = KDC_GENRES.find((item) =>
      genreText.includes(item.label),
    );
    if (partialMatch) return partialMatch.code;
  }

  const titleText = book.title?.trim();
  if (titleText) {
    const inferred = normalizeKdcMajorCode(
      inferFallbackGenreFromTitle(titleText).kdcCode,
    );
    if (inferred) return inferred;
  }

  return "other";
}

function computeTier(totalCompletedCount: number): PassportTier {
  let currentIndex = 0;
  for (let i = 0; i < TIER_DEFINITIONS.length; i += 1) {
    if (totalCompletedCount >= TIER_DEFINITIONS[i].minCompleted) {
      currentIndex = i;
    }
  }

  const current = TIER_DEFINITIONS[currentIndex];
  const next = TIER_DEFINITIONS[currentIndex + 1] ?? null;

  return {
    name: current.name,
    minCompleted: current.minCompleted,
    nextTierName: next ? next.name : null,
    remainingToNext: next
      ? Math.max(0, next.minCompleted - totalCompletedCount)
      : 0,
  };
}

const VISA_TIER_LABELS: Record<VisaTierLevel, VisaTierLabel> = {
  0: "미달성",
  1: "Tier I",
  2: "Tier II",
  3: "Tier III",
  4: "Tier IV",
};

export function computeTierLevel(
  current: number,
  tiers: readonly [number, number, number, number],
): VisaTierLevel {
  if (current >= tiers[3]) return 4;
  if (current >= tiers[2]) return 3;
  if (current >= tiers[1]) return 2;
  if (current >= tiers[0]) return 1;
  return 0;
}

function computeLongestMonthlyStreak(monthIndices: Set<number>): number {
  if (monthIndices.size === 0) return 0;

  const sorted = [...monthIndices].sort((a, b) => a - b);
  let longest = 1;
  let currentStreak = 1;

  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === sorted[i - 1] + 1) {
      currentStreak += 1;
      if (currentStreak > longest) {
        longest = currentStreak;
      }
    } else {
      currentStreak = 1;
    }
  }

  return longest;
}

const VISA_MASTER_TITLES: Record<PassportVisaId, string> = {
  total_books: "서가의 주인",
  mileage: "만 리 항해자",
  long_haul: "벽돌책 정복자",
  express: "초음속 독서가",
  monthly_streak: "무착륙 비행사",
  best_month: "다독의 계절",
  careful_log: "완벽한 기록가",
  horizon: "전 장르 탐험가",
};

function createVisa(
  id: PassportVisaId,
  name: string,
  current: number,
  tiers: readonly [number, number, number, number],
  unit: string,
  conditionText: string,
): PassportVisa {
  const safeCurrent = Math.max(0, current);
  const tierLevel = computeTierLevel(safeCurrent, tiers);
  const isMaxTier = tierLevel === 4;
  const nextGoal = isMaxTier ? null : tiers[tierLevel];
  const goal = nextGoal ?? tiers[3];
  const progressPercent = isMaxTier
    ? 100
    : goal > 0
      ? Math.min(100, Math.round((safeCurrent / goal) * 100))
      : 100;

  return {
    id,
    name,
    current: safeCurrent,
    goal,
    nextGoal,
    tiers,
    tierLevel,
    tierLabel: VISA_TIER_LABELS[tierLevel],
    isMaxTier,
    masterTitle: VISA_MASTER_TITLES[id],
    maxGoal: tiers[3],
    overflowAmount: isMaxTier ? Math.max(0, safeCurrent - tiers[3]) : 0,
    unit,
    unlocked: tierLevel >= 1,
    progressPercent,
    conditionText,
  };
}

function computeVisas(allCompleted: UserBookWithInfo[]): PassportVisa[] {
  const completedCount = allCompleted.length;

  let totalPages = 0;
  let longHaulCount = 0;
  let expressCount = 0;
  let carefulLogCount = 0;
  const monthIndices = new Set<number>();
  const monthlyCounts = new Map<string, number>();
  const distinctGenres = new Set<PassportGenreKey>();

  for (const item of allCompleted) {
    const pages = resolveBookPages(item);
    totalPages += pages;
    if (pages >= 500) {
      longHaulCount += 1;
    }

    const parsedEnd = parseDateOnly(item.end_date);
    if (parsedEnd) {
      const stayDays = computeStayDays(item.start_date, item.end_date);
      if (stayDays !== null && stayDays <= 3) {
        expressCount += 1;
      }

      monthIndices.add(parsedEnd.year * 12 + (parsedEnd.month - 1));

      const monthKey = `${parsedEnd.year}-${parsedEnd.month}`;
      monthlyCounts.set(monthKey, (monthlyCounts.get(monthKey) ?? 0) + 1);
    }

    const hasValidEndDate = parsedEnd !== null;
    const hasValidRating =
      item.rating !== null && item.rating >= 1 && item.rating <= 5;
    if (hasValidEndDate && hasValidRating) {
      carefulLogCount += 1;
    }

    const genreKey = resolveStampGenreKey(item.book);
    if (genreKey !== "other") {
      distinctGenres.add(genreKey);
    }
  }

  const longestMonthlyStreak = computeLongestMonthlyStreak(monthIndices);
  let bestMonthCount = 0;
  for (const count of monthlyCounts.values()) {
    if (count > bestMonthCount) {
      bestMonthCount = count;
    }
  }

  return [
    createVisa(
      "total_books",
      "누적 완독",
      completedCount,
      [1, 5, 15, 30],
      "권",
      "누적 완독 도서 권수",
    ),
    createVisa(
      "mileage",
      "마일리지",
      totalPages,
      [1000, 3000, 7000, 15000],
      "km",
      "누적 완독 거리(1p = 1km)",
    ),
    createVisa(
      "long_haul",
      "장거리 항해자",
      longHaulCount,
      [1, 3, 7, 15],
      "권",
      "500p 이상 벽돌책 완독",
    ),
    createVisa(
      "express",
      "쾌속 직항",
      expressCount,
      [1, 3, 8, 15],
      "권",
      "3일 이내 완독",
    ),
    createVisa(
      "monthly_streak",
      "월간 연속 비행",
      longestMonthlyStreak,
      [2, 4, 6, 12],
      "개월",
      "매달 1권 이상 연속 완독 최장 기록",
    ),
    createVisa(
      "best_month",
      "한 달 최다 완독",
      bestMonthCount,
      [2, 4, 6, 10],
      "권",
      "단일 월 최다 완독 권수",
    ),
    createVisa(
      "careful_log",
      "꼼꼼한 기록가",
      carefulLogCount,
      [3, 10, 25, 50],
      "권",
      "완독일과 별점을 모두 기록한 완독",
    ),
    createVisa(
      "horizon",
      "지평선 확장",
      distinctGenres.size,
      [2, 4, 6, 8],
      "장르",
      "서로 다른 장르 완독",
    ),
  ];
}

function buildInFlightBooks(userBooks: UserBookWithInfo[]): InFlightBook[] {
  const result: InFlightBook[] = [];

  for (const item of userBooks) {
    if (item.status !== "reading") continue;

    const currentPage = Math.max(0, item.current_page ?? 0);
    const rawTotal = item.page_count_override ?? item.book.page_count ?? null;
    const totalPages = rawTotal !== null && rawTotal > 0 ? rawTotal : null;

    const progressPercent =
      totalPages !== null
        ? Math.min(100, Math.round((currentPage / totalPages) * 100))
        : null;
    const remainingPages =
      totalPages !== null ? Math.max(0, totalPages - currentPage) : null;

    result.push({
      userBookId: item.id,
      title: item.book.title,
      author: item.book.author,
      currentPage,
      totalPages,
      progressPercent,
      remainingPages,
    });
  }

  return result;
}

export function computePassportData(
  userBooks: UserBookWithInfo[],
  yearFilter: number | "all" = "all",
): PassportData {
  const allCompleted = userBooks.filter((item) => item.status === "completed");

  const yearSet = new Set<number>();
  for (const item of allCompleted) {
    const parsed = parseDateOnly(item.end_date);
    if (parsed) {
      yearSet.add(parsed.year);
    }
  }
  const availableYears = [...yearSet].sort((a, b) => b - a);

  const filteredCompleted =
    yearFilter === "all"
      ? allCompleted
      : allCompleted.filter((item) => {
          const parsed = parseDateOnly(item.end_date);
          return parsed !== null && parsed.year === yearFilter;
        });

  const sortedCompleted = [...filteredCompleted].sort((a, b) => {
    const dateA = parseDateOnly(a.end_date);
    const dateB = parseDateOnly(b.end_date);

    if (dateA && dateB) {
      const dateCmp = (a.end_date as string).localeCompare(
        b.end_date as string,
      );
      if (dateCmp !== 0) return dateCmp;
    } else if (dateA && !dateB) {
      return -1;
    } else if (!dateA && dateB) {
      return 1;
    }

    return a.created_at.localeCompare(b.created_at);
  });

  const seasonCounts: Record<ActiveSeason, number> = {
    spring: 0,
    summer: 0,
    autumn: 0,
    winter: 0,
  };

  let totalDistanceKm = 0;

  const stamps: PassportStamp[] = sortedCompleted.map((item) => {
    const parsedEnd = parseDateOnly(item.end_date);
    const completedDate = parsedEnd ? item.end_date : null;
    const season = getSeasonFromDate(completedDate);
    if (season !== "timeless") {
      seasonCounts[season] += 1;
    }

    const pages = resolveBookPages(item);
    totalDistanceKm += pages;

    const stayDays = computeStayDays(item.start_date, completedDate);
    const badges = buildStampBadges(pages, stayDays, item.rating);

    return {
      userBookId: item.id,
      title: item.book.title,
      author: item.book.author,
      season,
      completedDate,
      stayDays,
      pages,
      rating: item.rating,
      folderId: item.folder_id,
      genre: resolveGenre(item),
      genreKey: resolveStampGenreKey(item.book),
      badges,
      rotationDeg: computeRotationDeg(item.id),
    };
  });

  const totalCompletedCount = allCompleted.length;
  const tier = computeTier(totalCompletedCount);
  const visas = computeVisas(allCompleted);
  const unlockedVisaCount = visas.filter((visa) => visa.unlocked).length;
  const masteredVisaIds = visas
    .filter((visa) => visa.isMaxTier)
    .map((visa) => visa.id);
  const inFlightBooks = buildInFlightBooks(userBooks);

  return {
    availableYears,
    stamps,
    inFlightBooks,
    seasonCounts,
    totalCompletedCount,
    totalDistanceKm,
    tier,
    visas,
    unlockedVisaCount,
    masteredVisaIds,
    masteredVisaCount: masteredVisaIds.length,
  };
}

export function extractNoteExcerpt(
  notesMd: string | null,
  maxLength = 140,
): string | null {
  if (!notesMd) return null;

  const cleanedLines = notesMd
    .split(/\r?\n/)
    .map((line) => {
      let text = line.trim();
      if (!text) return "";
      if (/^```/.test(text)) return "";

      // Strip leading block markers repeatedly (e.g., "> - # heading")
      let prev = "";
      while (prev !== text) {
        prev = text;
        text = text
          .replace(/^#{1,6}(?:\s+|$)/, "")
          .replace(/^>(?:\s+|$)/, "")
          .replace(/^[-*+](?:\s+|$)/, "")
          .replace(/^\d+\.(?:\s+|$)/, "")
          .replace(/^\[[ xX]\](?:\s+|$)/, "")
          .trim();
      }

      // Strip inline markdown syntax
      text = text
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/(\*\*|__|~~)/g, "")
        .replace(/[*_`]/g, "")
        .trim();

      return text;
    })
    .filter((line) => line.length > 0);

  const joined = cleanedLines.join(" ").replace(/\s+/g, " ").trim();
  if (!joined) return null;

  if (joined.length <= maxLength) {
    return joined;
  }

  if (maxLength <= 1) {
    return joined.slice(0, Math.max(0, maxLength));
  }

  return `${joined.slice(0, maxLength - 1).trimEnd()}…`;
}

export function buildPassportNumber(
  userId: string | null,
  createdAt?: string,
): string {
  if (!userId || !userId.trim()) {
    return "TEMP-PASS";
  }

  let year = new Date().getFullYear();
  if (createdAt) {
    const parsedDate = new Date(createdAt);
    if (!Number.isNaN(parsedDate.getTime())) {
      year = parsedDate.getFullYear();
    }
  }

  const code = hashString(userId.trim())
    .toString(36)
    .toUpperCase()
    .padStart(4, "0")
    .slice(-4);

  return `BL-${year}-${code}`;
}
