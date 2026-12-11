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

export type PassportVisa = {
  id: string;
  name: string;
  current: number;
  goal: number;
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

function createVisa(
  id: string,
  name: string,
  current: number,
  goal: number,
  unit: string,
  conditionText: string,
): PassportVisa {
  const safeCurrent = Math.max(0, current);
  const progressPercent =
    goal > 0 ? Math.min(100, Math.round((safeCurrent / goal) * 100)) : 100;

  return {
    id,
    name,
    current: safeCurrent,
    goal,
    unit,
    unlocked: safeCurrent >= goal,
    progressPercent,
    conditionText,
  };
}

function computeVisas(allCompleted: UserBookWithInfo[]): PassportVisa[] {
  const completedCount = allCompleted.length;

  const activeSeasons = new Set<ActiveSeason>();
  let longHaulCount = 0;
  let carefulLogCount = 0;
  const folderCounts = new Map<string, number>();
  const distinctGenres = new Set<string>();
  let totalPages = 0;
  let fiveStarCount = 0;

  for (const item of allCompleted) {
    const season = getSeasonFromDate(item.end_date);
    if (season !== "timeless") {
      activeSeasons.add(season);
    }

    const pages = resolveBookPages(item);
    totalPages += pages;
    if (pages >= 500) {
      longHaulCount += 1;
    }

    const hasValidEndDate = parseDateOnly(item.end_date) !== null;
    const hasValidRating =
      item.rating !== null && item.rating >= 1 && item.rating <= 5;
    if (hasValidEndDate && hasValidRating) {
      carefulLogCount += 1;
    }

    if (item.folder_id) {
      folderCounts.set(
        item.folder_id,
        (folderCounts.get(item.folder_id) ?? 0) + 1,
      );
    }

    const genre = resolveGenre(item);
    if (genre) {
      distinctGenres.add(genre);
    }

    if (item.rating === 5) {
      fiveStarCount += 1;
    }
  }

  let maxFolderCount = 0;
  for (const count of folderCounts.values()) {
    if (count > maxFolderCount) {
      maxFolderCount = count;
    }
  }

  return [
    createVisa("first", "첫 출국", completedCount, 1, "권", "1권 완독"),
    createVisa(
      "four_seasons",
      "사계절 여행자",
      activeSeasons.size,
      4,
      "계절",
      "봄·여름·가을·겨울 각 1권 이상 완독",
    ),
    createVisa(
      "long_haul",
      "장거리 항해자",
      longHaulCount,
      1,
      "권",
      "500p 이상 도서 1권 완독",
    ),
    createVisa(
      "careful_log",
      "꼼꼼한 기록가",
      carefulLogCount,
      5,
      "권",
      "완독일과 별점을 모두 기록한 완독 5권",
    ),
    createVisa(
      "series",
      "시리즈 정주행",
      maxFolderCount,
      3,
      "권",
      "같은 폴더 내 완독 도서 3권",
    ),
    createVisa(
      "horizon",
      "지평선 확장",
      distinctGenres.size,
      3,
      "장르",
      "서로 다른 장르 3개 이상 완독",
    ),
    createVisa(
      "mileage",
      "마일리지 5,000km",
      totalPages,
      5000,
      "km",
      "누적 완독 거리 5,000km 달성",
    ),
    createVisa(
      "stars",
      "별빛 수집가",
      fiveStarCount,
      5,
      "권",
      "별점 5점 완독 도서 5권",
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
      badges,
      rotationDeg: computeRotationDeg(item.id),
    };
  });

  const totalCompletedCount = allCompleted.length;
  const tier = computeTier(totalCompletedCount);
  const visas = computeVisas(allCompleted);
  const unlockedVisaCount = visas.filter((visa) => visa.unlocked).length;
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
