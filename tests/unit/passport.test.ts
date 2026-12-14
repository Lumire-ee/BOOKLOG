import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getEquippedVisaTitleId,
  setEquippedVisaTitleId,
} from "@/features/stats/lib/passportTitleStorage";
import {
  buildPassportNumber,
  computePassportData,
  computeTierLevel,
  extractNoteExcerpt,
  getCurrentSeason,
  getSeasonFromDate,
  PASSPORT_GENRE_STAMPS,
  PASSPORT_SEASONS,
  resolveStampGenreKey,
} from "@/features/stats/lib/passport";
import type { UserBookWithInfo } from "@/shared/types/db";

type BookOverrides = Partial<Omit<UserBookWithInfo, "book">> & {
  book?: Partial<UserBookWithInfo["book"]>;
};

function makeUserBook(
  id: string,
  overrides: BookOverrides = {},
): UserBookWithInfo {
  const { book: bookOverrides, ...rest } = overrides;
  return {
    id,
    user_id: "user-1",
    book_id: `book-${id}`,
    folder_id: null,
    status: "completed",
    start_date: "2026-03-01",
    end_date: "2026-03-05",
    current_page: 250,
    page_count_override: null,
    rating: 4,
    notes_md: null,
    created_at: "2026-03-01T00:00:00.000Z",
    ...rest,
    book: {
      id: `book-${id}`,
      isbn: "9788937460777",
      title: `도서 ${id}`,
      author: "작가",
      thumbnail: null,
      publisher: "출판사",
      page_count: 300,
      created_at: "2026-03-01T00:00:00.000Z",
      genre: null,
      kdc_code: null,
      ...bookOverrides,
    },
  };
}

describe("passport 도메인 로직", () => {
  describe("getSeasonFromDate / getCurrentSeason", () => {
    it("월별로 봄·여름·가을·겨울을 정확히 분류한다", () => {
      expect(getSeasonFromDate("2026-03-01")).toBe("spring");
      expect(getSeasonFromDate("2026-05-31")).toBe("spring");
      expect(getSeasonFromDate("2026-06-01")).toBe("summer");
      expect(getSeasonFromDate("2026-08-15")).toBe("summer");
      expect(getSeasonFromDate("2026-09-01")).toBe("autumn");
      expect(getSeasonFromDate("2026-11-30")).toBe("autumn");
      expect(getSeasonFromDate("2026-12-01")).toBe("winter");
      expect(getSeasonFromDate("2026-01-15")).toBe("winter");
      expect(getSeasonFromDate("2026-02-28")).toBe("winter");
    });

    it("null이거나 유효하지 않은 날짜는 timeless를 반환한다", () => {
      expect(getSeasonFromDate(null)).toBe("timeless");
      expect(getSeasonFromDate("")).toBe("timeless");
      expect(getSeasonFromDate("2026-13-01")).toBe("timeless");
      expect(getSeasonFromDate("2026-02-31")).toBe("timeless");
      expect(getSeasonFromDate("invalid-date")).toBe("timeless");
    });

    it("getCurrentSeason은 전달받은 Date 기준으로 활성 계절을 반환한다", () => {
      expect(getCurrentSeason(new Date(2026, 3, 10))).toBe("spring");
      expect(getCurrentSeason(new Date(2026, 6, 10))).toBe("summer");
      expect(getCurrentSeason(new Date(2026, 9, 10))).toBe("autumn");
      expect(getCurrentSeason(new Date(2026, 0, 10))).toBe("winter");
    });

    it("PASSPORT_SEASONS 메타데이터가 5개 계절을 모두 포함한다", () => {
      expect(PASSPORT_SEASONS.spring).toMatchObject({
        label: "봄",
        en: "SPRING",
        shape: "arch",
        color: "#4e7c63",
      });
      expect(PASSPORT_SEASONS.timeless).toMatchObject({
        label: "날짜 미상",
        en: "TIMELESS",
        shape: "rect",
        color: "#78756e",
      });
    });
  });

  describe("computePassportData", () => {
    it("빈 목록일 때 기본 여권 데이터를 반환한다", () => {
      const data = computePassportData([]);

      expect(data.availableYears).toEqual([]);
      expect(data.stamps).toEqual([]);
      expect(data.inFlightBooks).toEqual([]);
      expect(data.seasonCounts).toEqual({
        spring: 0,
        summer: 0,
        autumn: 0,
        winter: 0,
      });
      expect(data.totalCompletedCount).toBe(0);
      expect(data.totalDistanceKm).toBe(0);
      expect(data.tier).toEqual({
        name: "초보 여행자",
        minCompleted: 0,
        nextTierName: "주말 탐험가",
        remainingToNext: 3,
      });
      expect(data.visas).toHaveLength(8);
      expect(data.unlockedVisaCount).toBe(0);
    });

    it("연도 필터는 stamps, seasonCounts, totalDistanceKm에만 적용되고 비자와 등급은 전체 누적을 유지한다", () => {
      const books = [
        makeUserBook("b1", {
          start_date: "2025-03-01",
          end_date: "2025-03-02",
          rating: 5,
          book: { page_count: 600, genre: "문학" },
        }),
        makeUserBook("b2", {
          start_date: "2026-07-01",
          end_date: "2026-07-10",
          rating: 4,
          book: { page_count: 200, genre: "자연과학" },
        }),
        makeUserBook("b3", {
          start_date: null,
          end_date: null,
          rating: 3,
          book: { page_count: 150, genre: "역사" },
        }),
      ];

      const allData = computePassportData(books, "all");
      expect(allData.availableYears).toEqual([2026, 2025]);
      expect(allData.stamps).toHaveLength(3);
      expect(allData.totalCompletedCount).toBe(3);
      expect(allData.totalDistanceKm).toBe(950);
      expect(allData.seasonCounts).toEqual({
        spring: 1,
        summer: 1,
        autumn: 0,
        winter: 0,
      });
      expect(allData.tier.name).toBe("주말 탐험가");

      const year2026 = computePassportData(books, 2026);
      expect(year2026.stamps).toHaveLength(1);
      expect(year2026.stamps[0].userBookId).toBe("b2");
      expect(year2026.totalDistanceKm).toBe(200);
      expect(year2026.seasonCounts).toEqual({
        spring: 0,
        summer: 1,
        autumn: 0,
        winter: 0,
      });
      // 전체 누적 유지 검증
      expect(year2026.totalCompletedCount).toBe(3);
      expect(year2026.tier.name).toBe("주말 탐험가");
      expect(year2026.visas.find((v) => v.id === "total_books")?.current).toBe(
        3,
      );
      expect(year2026.visas.find((v) => v.id === "mileage")?.current).toBe(950);
      expect(year2026.visas.find((v) => v.id === "long_haul")?.unlocked).toBe(
        true,
      );
      expect(year2026.visas.find((v) => v.id === "express")?.unlocked).toBe(
        true,
      );
      const horizon = year2026.visas.find((v) => v.id === "horizon");
      expect(horizon?.current).toBe(3);
      expect(horizon?.unlocked).toBe(true);
    });

    it("stamps 정렬(end_date 오름차순, null 뒤로, 동일 시 created_at 오름차순), 배지, 페이지 우선순위, 결정적 회전값을 계산한다", () => {
      const books = [
        makeUserBook("timeless-2", {
          end_date: null,
          created_at: "2026-01-02T00:00:00.000Z",
          page_count_override: null,
          current_page: -20,
          book: { page_count: null },
        }),
        makeUserBook("timeless-1", {
          end_date: null,
          created_at: "2026-01-01T00:00:00.000Z",
          page_count_override: null,
          current_page: 120,
          book: { page_count: null },
        }),
        makeUserBook("same-date-b", {
          start_date: "2026-04-01",
          end_date: "2026-04-03",
          created_at: "2026-04-03T12:00:00.000Z",
          page_count_override: 520,
          rating: 5,
          book: { page_count: 300, kdc_code: "500" },
        }),
        makeUserBook("same-date-a", {
          start_date: "2026-04-10",
          end_date: "2026-04-03",
          created_at: "2026-04-03T09:00:00.000Z",
          rating: 4,
          book: { page_count: 280 },
        }),
        makeUserBook("earliest", {
          start_date: "2026-02-01",
          end_date: "2026-02-10",
          created_at: "2026-02-10T00:00:00.000Z",
        }),
      ];

      const data = computePassportData(books);
      expect(data.stamps.map((s) => s.userBookId)).toEqual([
        "earliest",
        "same-date-a",
        "same-date-b",
        "timeless-1",
        "timeless-2",
      ]);

      const badgeBook = data.stamps.find((s) => s.userBookId === "same-date-b");
      expect(badgeBook?.pages).toBe(520);
      expect(badgeBook?.stayDays).toBe(3);
      expect(badgeBook?.genreKey).toBe("5");
      expect(badgeBook?.badges.map((b) => b.code)).toEqual([
        "LONG",
        "EXP",
        "BEST",
      ]);

      const reversedDateBook = data.stamps.find(
        (s) => s.userBookId === "same-date-a",
      );
      expect(reversedDateBook?.stayDays).toBeNull();

      const timelessZero = data.stamps.find(
        (s) => s.userBookId === "timeless-2",
      );
      expect(timelessZero?.season).toBe("timeless");
      expect(timelessZero?.pages).toBe(0);

      // rotationDeg 결정적 & 범위 확인
      const dataAgain = computePassportData(books);
      data.stamps.forEach((stamp, index) => {
        expect(stamp.rotationDeg).toBe(dataAgain.stamps[index].rotationDeg);
        expect(stamp.rotationDeg).toBeGreaterThanOrEqual(-6);
        expect(stamp.rotationDeg).toBeLessThanOrEqual(6);
      });
    });

    it("8종 특별 비자의 메타데이터와 4단계 티어 승급 경계값(0 → 1 → 2 → 3 → 4)을 정확히 계산한다", () => {
      // computeTierLevel 경계값 직접 검증
      const tiers = [1, 5, 15, 30] as const;
      expect(computeTierLevel(0, tiers)).toBe(0);
      expect(computeTierLevel(1, tiers)).toBe(1);
      expect(computeTierLevel(4, tiers)).toBe(1);
      expect(computeTierLevel(5, tiers)).toBe(2);
      expect(computeTierLevel(14, tiers)).toBe(2);
      expect(computeTierLevel(15, tiers)).toBe(3);
      expect(computeTierLevel(29, tiers)).toBe(3);
      expect(computeTierLevel(30, tiers)).toBe(4);
      expect(computeTierLevel(45, tiers)).toBe(4);

      // 빈 목록 초기 상태 검증
      const emptyData = computePassportData([]);
      expect(emptyData.visas.map((v) => v.id)).toEqual([
        "total_books",
        "mileage",
        "long_haul",
        "express",
        "monthly_streak",
        "best_month",
        "careful_log",
        "horizon",
      ]);
      for (const visa of emptyData.visas) {
        expect(visa.current).toBe(0);
        expect(visa.tierLevel).toBe(0);
        expect(visa.tierLabel).toBe("미달성");
        expect(visa.isMaxTier).toBe(false);
        expect(visa.nextGoal).toBe(visa.tiers[0]);
        expect(visa.goal).toBe(visa.tiers[0]);
        expect(visa.unlocked).toBe(false);
        expect(visa.progressPercent).toBe(0);
      }

      // 0 -> 1 -> 2 -> 3 -> 4 단계별 total_books 비자 확인
      const makeBooks = (count: number) =>
        Array.from({ length: count }, (_, i) =>
          makeUserBook(`tb-${i}`, {
            start_date: null,
            end_date: null,
            rating: null,
            book: { page_count: 100, genre: null, kdc_code: null },
          }),
        );

      const tier1 = computePassportData(makeBooks(3)).visas.find(
        (v) => v.id === "total_books",
      );
      expect(tier1).toMatchObject({
        current: 3,
        tiers: [1, 5, 15, 30],
        tierLevel: 1,
        tierLabel: "Tier I",
        isMaxTier: false,
        nextGoal: 5,
        goal: 5,
        unlocked: true,
        progressPercent: 60,
      });

      const tier2 = computePassportData(makeBooks(5)).visas.find(
        (v) => v.id === "total_books",
      );
      expect(tier2).toMatchObject({
        current: 5,
        tierLevel: 2,
        tierLabel: "Tier II",
        isMaxTier: false,
        nextGoal: 15,
        goal: 15,
        unlocked: true,
        progressPercent: 33,
      });

      const tier3 = computePassportData(makeBooks(15)).visas.find(
        (v) => v.id === "total_books",
      );
      expect(tier3).toMatchObject({
        current: 15,
        tierLevel: 3,
        tierLabel: "Tier III",
        isMaxTier: false,
        nextGoal: 30,
        goal: 30,
        unlocked: true,
        progressPercent: 50,
      });

      const tier4 = computePassportData(makeBooks(32)).visas.find(
        (v) => v.id === "total_books",
      );
      expect(tier4).toMatchObject({
        current: 32,
        tierLevel: 4,
        tierLabel: "Tier IV",
        isMaxTier: true,
        nextGoal: null,
        goal: 30,
        unlocked: true,
        progressPercent: 100,
      });
    });

    it("monthly_streak는 연도 경계 연속과 중간 빈 달 분리, 1달 기록을 정확히 계산한다", () => {
      // 1달만 있으면 최장 연속 기록 = 1 (미달성, tiers[0] = 2)
      const singleMonth = computePassportData([
        makeUserBook("s1", { end_date: "2025-11-05" }),
        makeUserBook("s2", { end_date: "2025-11-20" }),
      ]);
      expect(
        singleMonth.visas.find((v) => v.id === "monthly_streak"),
      ).toMatchObject({
        current: 1,
        tierLevel: 0,
        tierLabel: "미달성",
        unlocked: false,
        progressPercent: 50,
      });

      // 2025-08 ~ 2025-09 (2개월) 후 2025-10 공백, 2025-11 ~ 2026-02 (4개월, 연도 경계 통과)
      const streakBooks = [
        makeUserBook("m1", { end_date: "2025-08-10" }),
        makeUserBook("m2", { end_date: "2025-09-10" }),
        // 2025-10 없음
        makeUserBook("m3", { end_date: "2025-11-10" }),
        makeUserBook("m4", { end_date: "2025-12-01" }),
        makeUserBook("m5", { end_date: "2025-12-25" }), // 같은 달 중복
        makeUserBook("m6", { end_date: "2026-01-05" }), // 연도 경계
        makeUserBook("m7", { end_date: "2026-02-15" }),
        makeUserBook("m-invalid", { end_date: "2026-99-01" }), // 무효 날짜 제외
        makeUserBook("m-null", { end_date: null }), // null 제외
      ];

      const streakVisa = computePassportData(streakBooks).visas.find(
        (v) => v.id === "monthly_streak",
      );
      expect(streakVisa).toMatchObject({
        current: 4,
        tierLevel: 2,
        tierLabel: "Tier II",
        nextGoal: 6,
        goal: 6,
        unlocked: true,
      });
    });

    it("best_month는 유효한 end_date 기준으로 단일 월 최다 완독 권수를 집계한다", () => {
      const books = [
        makeUserBook("bm1", { end_date: "2026-01-02" }),
        makeUserBook("bm2", { end_date: "2026-02-01" }),
        makeUserBook("bm3", { end_date: "2026-02-10" }),
        makeUserBook("bm4", { end_date: "2026-02-20" }),
        makeUserBook("bm5", { end_date: "2026-02-28" }),
        makeUserBook("bm-null-1", { end_date: null }),
        makeUserBook("bm-null-2", { end_date: null }),
        makeUserBook("bm-null-3", { end_date: null }),
        makeUserBook("bm-null-4", { end_date: null }),
        makeUserBook("bm-null-5", { end_date: "invalid" }),
      ];

      const bestMonthVisa = computePassportData(books).visas.find(
        (v) => v.id === "best_month",
      );
      expect(bestMonthVisa).toMatchObject({
        current: 4,
        tierLevel: 2,
        tierLabel: "Tier II",
        nextGoal: 6,
        goal: 6,
        unlocked: true,
      });
    });

    it("express는 stayDays <= 3만 집계하고 역전 날짜와 유효하지 않은 완독일은 제외한다", () => {
      const books = [
        // 당일 완독 (stayDays = 1) -> 포함
        makeUserBook("e1", {
          start_date: "2026-03-01",
          end_date: "2026-03-01",
        }),
        // 3일 완독 (stayDays = 3) -> 포함
        makeUserBook("e2", {
          start_date: "2026-03-01",
          end_date: "2026-03-03",
        }),
        // 4일 완독 (stayDays = 4) -> 제외
        makeUserBook("e3", {
          start_date: "2026-03-01",
          end_date: "2026-03-04",
        }),
        // 역전 날짜 -> 제외
        makeUserBook("e4", {
          start_date: "2026-03-10",
          end_date: "2026-03-05",
        }),
        // 완독일 무효 -> 제외
        makeUserBook("e5", {
          start_date: "2026-03-01",
          end_date: "2026-02-30",
        }),
        // 시작일 null -> 제외
        makeUserBook("e6", {
          start_date: null,
          end_date: "2026-03-01",
        }),
      ];

      const expressVisa = computePassportData(books).visas.find(
        (v) => v.id === "express",
      );
      expect(expressVisa).toMatchObject({
        current: 2,
        tierLevel: 1,
        tierLabel: "Tier I",
        nextGoal: 3,
        goal: 3,
        unlocked: true,
      });
    });

    it("horizon은 resolveStampGenreKey 기준으로 'other'를 제외한 고유 장르 수를 집계하고, 나머지 비자도 정확히 계산한다", () => {
      const books = [
        // kdc_code="813" -> "8"(문학), 600p(long_haul), 1일(express), 별점5+유효일(careful_log)
        makeUserBook("h1", {
          start_date: "2026-01-01",
          end_date: "2026-01-01",
          rating: 5,
          book: {
            page_count: 600,
            kdc_code: "813",
            genre: null,
            title: "소설1",
          },
        }),
        // genre="한국문학" -> 동일 "8"(문학, 중복 제거), 400p, 별점 없음
        makeUserBook("h2", {
          start_date: "2026-02-01",
          end_date: "2026-02-10",
          rating: null,
          book: {
            page_count: 400,
            kdc_code: null,
            genre: "한국문학",
            title: "소설2",
          },
        }),
        // title="클린 코드" -> "5"(기술과학)
        makeUserBook("h3", {
          start_date: "2026-03-01",
          end_date: "2026-03-02",
          rating: 4,
          book: {
            page_count: 500,
            kdc_code: null,
            genre: null,
            title: "클린 코드",
          },
        }),
        // genre="자연과학" -> "4"(자연과학)
        makeUserBook("h4", {
          start_date: "2026-04-01",
          end_date: "2026-04-20",
          rating: 3,
          book: {
            page_count: 500,
            kdc_code: null,
            genre: "자연과학",
            title: "책",
          },
        }),
        // 분류 불가 -> "other" (horizon에서 제외)
        makeUserBook("h5", {
          start_date: "2026-04-02",
          end_date: null,
          rating: 5, // end_date null이므로 careful_log 제외
          book: {
            page_count: 1000,
            kdc_code: null,
            genre: "미분류",
            title: "제목없음",
          },
        }),
      ];

      const data = computePassportData(books);
      const visaMap = new Map(data.visas.map((v) => [v.id, v]));

      expect(visaMap.get("horizon")).toMatchObject({
        current: 3, // "8", "5", "4" ("other" 제외)
        tierLevel: 1,
        tierLabel: "Tier I",
        nextGoal: 4,
        unlocked: true,
      });
      expect(visaMap.get("long_haul")).toMatchObject({
        current: 4, // h1(600), h3(500), h4(500), h5(1000)
        tierLevel: 2,
        tierLabel: "Tier II",
        nextGoal: 7,
      });
      expect(visaMap.get("mileage")).toMatchObject({
        current: 3000, // 600 + 400 + 500 + 500 + 1000
        tierLevel: 2,
        tierLabel: "Tier II",
        nextGoal: 7000,
      });
      expect(visaMap.get("careful_log")).toMatchObject({
        current: 3, // h1, h3, h4
        tierLevel: 1,
        tierLabel: "Tier I",
        nextGoal: 10,
      });
      expect(data.unlockedVisaCount).toBe(7); // best_month는 1권으로 미달성(tiers[0]=2)
    });

    it("등급 경계값(0, 2, 3, 9, 10, 24, 25, 49, 50)을 정확히 계산한다", () => {
      const makeN = (count: number) =>
        Array.from({ length: count }, (_, i) => makeUserBook(`tier-${i}`));

      expect(computePassportData(makeN(2)).tier).toEqual({
        name: "초보 여행자",
        minCompleted: 0,
        nextTierName: "주말 탐험가",
        remainingToNext: 1,
      });
      expect(computePassportData(makeN(3)).tier).toEqual({
        name: "주말 탐험가",
        minCompleted: 3,
        nextTierName: "대륙 횡단자",
        remainingToNext: 7,
      });
      expect(computePassportData(makeN(9)).tier).toEqual({
        name: "주말 탐험가",
        minCompleted: 3,
        nextTierName: "대륙 횡단자",
        remainingToNext: 1,
      });
      expect(computePassportData(makeN(10)).tier).toEqual({
        name: "대륙 횡단자",
        minCompleted: 10,
        nextTierName: "세계 일주자",
        remainingToNext: 15,
      });
      expect(computePassportData(makeN(24)).tier.remainingToNext).toBe(1);
      expect(computePassportData(makeN(25)).tier).toEqual({
        name: "세계 일주자",
        minCompleted: 25,
        nextTierName: "전설의 항해사",
        remainingToNext: 25,
      });
      expect(computePassportData(makeN(49)).tier.remainingToNext).toBe(1);
      expect(computePassportData(makeN(50)).tier).toEqual({
        name: "전설의 항해사",
        minCompleted: 50,
        nextTierName: null,
        remainingToNext: 0,
      });
    });

    it("reading 상태 도서만 inFlightBooks로 계산한다", () => {
      const books = [
        makeUserBook("reading-1", {
          status: "reading",
          current_page: 150,
          page_count_override: 300,
          book: { title: "비행 중 1", author: "저자 1", page_count: 250 },
        }),
        makeUserBook("reading-no-total", {
          status: "reading",
          current_page: 40,
          page_count_override: null,
          book: { title: "비행 중 2", author: "저자 2", page_count: null },
        }),
        makeUserBook("reading-over", {
          status: "reading",
          current_page: 400,
          page_count_override: null,
          book: { title: "비행 중 3", author: "저자 3", page_count: 300 },
        }),
        makeUserBook("to-read", { status: "to_read" }),
        makeUserBook("completed", { status: "completed" }),
      ];

      const { inFlightBooks } = computePassportData(books);
      expect(inFlightBooks).toEqual([
        {
          userBookId: "reading-1",
          title: "비행 중 1",
          author: "저자 1",
          currentPage: 150,
          totalPages: 300,
          progressPercent: 50,
          remainingPages: 150,
        },
        {
          userBookId: "reading-no-total",
          title: "비행 중 2",
          author: "저자 2",
          currentPage: 40,
          totalPages: null,
          progressPercent: null,
          remainingPages: null,
        },
        {
          userBookId: "reading-over",
          title: "비행 중 3",
          author: "저자 3",
          currentPage: 400,
          totalPages: 300,
          progressPercent: 100,
          remainingPages: 0,
        },
      ]);
    });
  });

  describe("extractNoteExcerpt", () => {
    it("마크다운 기호를 제거하고 유의미한 텍스트를 반환한다", () => {
      const md = `
# 독서 기록
> **인상 깊은 문장**과 _여운_이 남는 책
- 첫 번째 포인트
- *두 번째* 포인트
      `;
      expect(extractNoteExcerpt(md)).toBe(
        "독서 기록 인상 깊은 문장과 여운이 남는 책 첫 번째 포인트 두 번째 포인트",
      );
    });

    it("maxLength를 초과하면 말줄임표로 절단한다", () => {
      const longText = "가나다라마바사아자차카타파하".repeat(15);
      const excerpt = extractNoteExcerpt(longText, 30);
      expect(excerpt).not.toBeNull();
      expect((excerpt as string).length).toBeLessThanOrEqual(30);
      expect(excerpt?.endsWith("…")).toBe(true);
    });

    it("비어있거나 마크다운 기호만 있으면 null을 반환한다", () => {
      expect(extractNoteExcerpt(null)).toBeNull();
      expect(extractNoteExcerpt("   \n\n  ")).toBeNull();
      expect(extractNoteExcerpt("# \n> \n- ")).toBeNull();
    });
  });

  describe("resolveStampGenreKey / PASSPORT_GENRE_STAMPS", () => {
    it("kdc_code가 유효하면 최우선으로 장르 키를 결정한다", () => {
      expect(
        resolveStampGenreKey({
          kdc_code: "140",
          genre: "문학",
          title: "클린 코드",
        }),
      ).toBe("1");
      expect(
        resolveStampGenreKey({
          kdc_code: "813.6",
          genre: null,
          title: null,
        }),
      ).toBe("8");
    });

    it("kdc_code가 없으면 genre 라벨 일치/포함으로 장르 키를 결정한다", () => {
      expect(
        resolveStampGenreKey({
          kdc_code: null,
          genre: "자연과학",
          title: "제목",
        }),
      ).toBe("4");
      expect(
        resolveStampGenreKey({
          kdc_code: "",
          genre: "한국문학",
          title: "제목",
        }),
      ).toBe("8");
    });

    it("kdc_code와 genre가 없으면 title 추론 폴백으로 결정하고, 모두 없으면 other를 반환한다", () => {
      expect(
        resolveStampGenreKey({
          kdc_code: null,
          genre: null,
          title: "클린 코드",
        }),
      ).toBe("5");
      expect(
        resolveStampGenreKey({
          kdc_code: null,
          genre: "미분류",
          title: "   ",
        }),
      ).toBe("other");
    });

    it("PASSPORT_GENRE_STAMPS가 11개 키(0~9, other)에 대해 shape와 symbol을 제공한다", () => {
      expect(Object.keys(PASSPORT_GENRE_STAMPS)).toHaveLength(11);
      expect(PASSPORT_GENRE_STAMPS["8"]).toEqual({
        key: "8",
        label: "문학",
        shape: "circle",
        symbol: "book",
      });
      expect(PASSPORT_GENRE_STAMPS.other).toEqual({
        key: "other",
        label: "기타",
        shape: "rect",
        symbol: "bookmark",
      });
    });
  });

  describe("buildPassportNumber", () => {
    it("게스트(null/빈 문자열)는 TEMP-PASS를 반환한다", () => {
      expect(buildPassportNumber(null)).toBe("TEMP-PASS");
      expect(buildPassportNumber("")).toBe("TEMP-PASS");
      expect(buildPassportNumber("   ")).toBe("TEMP-PASS");
    });

    it("로그인 유저는 BL-YYYY-XXXX 형식의 결정적 여권번호를 반환한다", () => {
      const num1 = buildPassportNumber(
        "550e8400-e29b-41d4-a716-446655440000",
        "2024-05-12T08:00:00.000Z",
      );
      const num2 = buildPassportNumber(
        "550e8400-e29b-41d4-a716-446655440000",
        "2024-05-12T08:00:00.000Z",
      );

      expect(num1).toMatch(/^BL-2024-[A-Z0-9]{4}$/);
      expect(num1).toBe(num2);
    });

    it("createdAt이 없거나 유효하지 않으면 현재 연도를 사용한다", () => {
      const currentYear = new Date().getFullYear();
      const num = buildPassportNumber("user-abc", "not-a-date");
      expect(num).toMatch(new RegExp(`^BL-${currentYear}-[A-Z0-9]{4}$`));
    });
  });

  describe("Tier IV 마스터 보상 메타데이터", () => {
    const visaOf = (data: ReturnType<typeof computePassportData>, id: string) =>
      data.visas.find((v) => v.id === id)!;

    it("비자별 고유 masterTitle과 maxGoal을 가진다", () => {
      const data = computePassportData([]);
      const titles = Object.fromEntries(
        data.visas.map((v) => [v.id, v.masterTitle]),
      );
      expect(titles).toEqual({
        total_books: "서가의 주인",
        mileage: "만 리 항해자",
        long_haul: "벽돌책 정복자",
        express: "초음속 독서가",
        monthly_streak: "무착륙 비행사",
        best_month: "다독의 계절",
        careful_log: "완벽한 기록가",
        horizon: "전 장르 탐험가",
      });
      expect(new Set(Object.values(titles)).size).toBe(8);
      for (const v of data.visas) {
        expect(v.maxGoal).toBe(v.tiers[3]);
      }
    });

    it("Tier IV 미만이면 overflowAmount는 0이고 마스터 목록이 비어 있다", () => {
      const books = Array.from({ length: 5 }, (_, i) => makeUserBook(`b${i}`));
      const data = computePassportData(books);
      expect(data.visas.every((v) => v.overflowAmount === 0)).toBe(true);
      expect(data.masteredVisaIds).toEqual([]);
      expect(data.masteredVisaCount).toBe(0);
    });

    it("Tier IV 초과분을 overflowAmount로 계산하고 마스터 비자를 순서대로 나열한다", () => {
      const books = Array.from({ length: 31 }, (_, i) =>
        makeUserBook(`m${i}`, { book: { page_count: 600 } }),
      );
      const data = computePassportData(books);

      expect(visaOf(data, "total_books").isMaxTier).toBe(true);
      expect(visaOf(data, "total_books").overflowAmount).toBe(1);
      expect(visaOf(data, "mileage").overflowAmount).toBe(31 * 600 - 15000);
      expect(visaOf(data, "long_haul").overflowAmount).toBe(31 - 15);
      expect(visaOf(data, "horizon").overflowAmount).toBe(0);

      expect(data.masteredVisaIds).toEqual(
        data.visas.filter((v) => v.isMaxTier).map((v) => v.id),
      );
      expect(data.masteredVisaIds.slice(0, 2)).toEqual([
        "total_books",
        "mileage",
      ]);
      expect(data.masteredVisaCount).toBe(data.masteredVisaIds.length);
    });
  });

  describe("passportTitleStorage", () => {
    const store = new Map<string, string>();
    const originalWindow = (globalThis as { window?: unknown }).window;

    beforeEach(() => {
      store.clear();
      (globalThis as { window?: unknown }).window = {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => void store.set(k, v),
          removeItem: (k: string) => void store.delete(k),
        },
      };
    });

    afterEach(() => {
      (globalThis as { window?: unknown }).window = originalWindow;
    });

    it("set/get/clear가 동작한다", () => {
      expect(getEquippedVisaTitleId("u1")).toBeNull();
      setEquippedVisaTitleId("u1", "mileage");
      expect(getEquippedVisaTitleId("u1")).toBe("mileage");
      expect(store.has("booklog:passport-equipped-title:v1:u1")).toBe(true);
      setEquippedVisaTitleId("u1", null);
      expect(getEquippedVisaTitleId("u1")).toBeNull();
      expect(store.size).toBe(0);
    });

    it("유효하지 않은 저장값은 null을 반환한다", () => {
      store.set("booklog:passport-equipped-title:v1:u1", "unknown");
      expect(getEquippedVisaTitleId("u1")).toBeNull();
    });

    it("사용자별로 분리되고 null은 guest 키를 쓴다", () => {
      setEquippedVisaTitleId("u1", "express");
      setEquippedVisaTitleId("u2", "horizon");
      setEquippedVisaTitleId(null, "best_month");
      expect(getEquippedVisaTitleId("u1")).toBe("express");
      expect(getEquippedVisaTitleId("u2")).toBe("horizon");
      expect(getEquippedVisaTitleId(null)).toBe("best_month");
      expect(store.has("booklog:passport-equipped-title:v1:guest")).toBe(true);
    });

    it("스토리지 오류는 삼키고 null을 반환한다", () => {
      (globalThis as { window?: unknown }).window = {
        localStorage: {
          getItem: () => {
            throw new Error("denied");
          },
          setItem: () => {
            throw new Error("denied");
          },
          removeItem: () => {
            throw new Error("denied");
          },
        },
      };
      expect(() => setEquippedVisaTitleId("u1", "mileage")).not.toThrow();
      expect(() => setEquippedVisaTitleId("u1", null)).not.toThrow();
      expect(getEquippedVisaTitleId("u1")).toBeNull();
    });

    it("window가 없으면 null을 반환한다", () => {
      (globalThis as { window?: unknown }).window = undefined;
      expect(getEquippedVisaTitleId("u1")).toBeNull();
      expect(() => setEquippedVisaTitleId("u1", "mileage")).not.toThrow();
    });
  });
});
