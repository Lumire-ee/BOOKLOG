import { describe, expect, it } from "vitest";
import {
  buildPassportNumber,
  computePassportData,
  extractNoteExcerpt,
  getCurrentSeason,
  getSeasonFromDate,
  PASSPORT_SEASONS,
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
          book: { page_count: 600, genre: "소설" },
        }),
        makeUserBook("b2", {
          start_date: "2026-07-01",
          end_date: "2026-07-10",
          rating: 4,
          book: { page_count: 200, genre: "과학" },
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
      const longHaul = year2026.visas.find((v) => v.id === "long_haul");
      expect(longHaul?.unlocked).toBe(true);
      const horizon = year2026.visas.find((v) => v.id === "horizon");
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
          book: { page_count: 300 },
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

    it("8종 비자의 달성 및 미달성 조건을 정확히 판정한다", () => {
      const books = [
        makeUserBook("v1", {
          end_date: "2026-03-10",
          rating: 5,
          folder_id: "series-a",
          book: { page_count: 1200, genre: "판타지" },
        }),
        makeUserBook("v2", {
          end_date: "2026-06-10",
          rating: 5,
          folder_id: "series-a",
          book: { page_count: 1000, genre: "SF" },
        }),
        makeUserBook("v3", {
          end_date: "2026-09-10",
          rating: 5,
          folder_id: "series-a",
          book: { page_count: 1000, genre: null, kdc_code: "813" },
        }),
        makeUserBook("v4", {
          end_date: "2026-12-10",
          rating: 5,
          folder_id: "series-b",
          book: { page_count: 1000, genre: "에세이" },
        }),
        makeUserBook("v5", {
          end_date: "2026-01-15",
          rating: 5,
          folder_id: null,
          book: { page_count: 900, genre: "판타지" },
        }),
      ];

      const data = computePassportData(books);
      expect(data.unlockedVisaCount).toBe(8);
      for (const visa of data.visas) {
        expect(visa.unlocked).toBe(true);
        expect(visa.progressPercent).toBe(100);
      }

      // 미달성 케이스: 1권만 완독, 200p, 별점 없음, 폴더 없음, 장르 없음
      const partial = computePassportData([
        makeUserBook("only-1", {
          end_date: "2026-04-01",
          rating: null,
          folder_id: null,
          book: { page_count: 200, genre: null, kdc_code: null },
        }),
      ]);
      expect(partial.unlockedVisaCount).toBe(1);
      expect(partial.visas.find((v) => v.id === "first")?.unlocked).toBe(true);
      expect(partial.visas.find((v) => v.id === "four_seasons")?.current).toBe(
        1,
      );
      expect(partial.visas.find((v) => v.id === "long_haul")?.unlocked).toBe(
        false,
      );
      expect(partial.visas.find((v) => v.id === "careful_log")?.current).toBe(
        0,
      );
      expect(partial.visas.find((v) => v.id === "series")?.current).toBe(0);
      expect(partial.visas.find((v) => v.id === "horizon")?.current).toBe(0);
      expect(partial.visas.find((v) => v.id === "mileage")?.current).toBe(200);
      expect(partial.visas.find((v) => v.id === "stars")?.current).toBe(0);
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
});
