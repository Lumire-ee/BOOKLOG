import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  computeSeasonalRecapData,
  getActiveRecapBannerInfo,
  getCurrentSeasonBucket,
  getPreviousSeasonBucket,
  getSeasonBucketForDate,
  parseSeasonRecapKey,
  resolveSpineWidthPx,
} from "@/features/stats/lib/seasonalRecap";
import {
  dismissRecapBanner,
  isRecapBannerDismissed,
} from "@/features/stats/lib/recapBannerStorage";
import type { UserBookWithInfo } from "@/shared/types/db";

function makeBook(overrides: {
  id: string;
  title?: string;
  author?: string;
  status?: UserBookWithInfo["status"];
  start_date?: string | null;
  end_date?: string | null;
  page_count?: number | null;
  page_count_override?: number | null;
  rating?: number | null;
  kdc_code?: string | null;
  genre?: string | null;
}): UserBookWithInfo {
  return {
    id: overrides.id,
    user_id: "user-1",
    book_id: `book-${overrides.id}`,
    folder_id: null,
    status: overrides.status ?? "completed",
    start_date: overrides.start_date ?? null,
    end_date: overrides.end_date ?? null,
    current_page: null,
    rating: overrides.rating ?? null,
    notes_md: null,
    created_at: "2026-01-01T00:00:00Z",
    page_count_override: overrides.page_count_override ?? null,
    book: {
      id: `book-${overrides.id}`,
      isbn: null,
      title: overrides.title ?? `Book ${overrides.id}`,
      author: overrides.author ?? "Author",
      thumbnail: null,
      publisher: null,
      page_count: overrides.page_count ?? 300,
      created_at: "2026-01-01T00:00:00Z",
      kdc_code: overrides.kdc_code ?? "800",
      genre: overrides.genre ?? "문학",
    },
  };
}

describe("seasonalRecap", () => {
  describe("getSeasonBucketForDate", () => {
    it("maps meteorological 3-month seasons including cross-year winter", () => {
      expect(getSeasonBucketForDate("2026-03-01")).toEqual({
        year: 2026,
        season: "spring",
        key: "2026-spring",
      });
      expect(getSeasonBucketForDate("2026-05-31")).toEqual({
        year: 2026,
        season: "spring",
        key: "2026-spring",
      });
      expect(getSeasonBucketForDate("2026-06-01")).toEqual({
        year: 2026,
        season: "summer",
        key: "2026-summer",
      });
      expect(getSeasonBucketForDate("2026-08-31")).toEqual({
        year: 2026,
        season: "summer",
        key: "2026-summer",
      });
      expect(getSeasonBucketForDate("2026-09-01")).toEqual({
        year: 2026,
        season: "autumn",
        key: "2026-autumn",
      });
      expect(getSeasonBucketForDate("2026-11-30")).toEqual({
        year: 2026,
        season: "autumn",
        key: "2026-autumn",
      });
      expect(getSeasonBucketForDate("2025-12-01")).toEqual({
        year: 2025,
        season: "winter",
        key: "2025-winter",
      });
      expect(getSeasonBucketForDate("2026-01-15")).toEqual({
        year: 2025,
        season: "winter",
        key: "2025-winter",
      });
      expect(getSeasonBucketForDate("2026-02-28")).toEqual({
        year: 2025,
        season: "winter",
        key: "2025-winter",
      });
    });

    it("returns null for null or invalid dates", () => {
      expect(getSeasonBucketForDate(null)).toBeNull();
      expect(getSeasonBucketForDate("")).toBeNull();
      expect(getSeasonBucketForDate("2026-02-30")).toBeNull();
      expect(getSeasonBucketForDate("not-a-date")).toBeNull();
    });
  });

  describe("KST current/previous season buckets", () => {
    it("uses Asia/Seoul timezone around UTC midnight boundary", () => {
      // 2026-02-28T15:00:00Z == 2026-03-01 00:00:00 KST (spring)
      const kstMarch1 = new Date("2026-02-28T15:00:00Z");
      expect(getCurrentSeasonBucket(kstMarch1)).toEqual({
        year: 2026,
        season: "spring",
        key: "2026-spring",
      });
      expect(getPreviousSeasonBucket(kstMarch1)).toEqual({
        year: 2025,
        season: "winter",
        key: "2025-winter",
      });

      // 2026-02-28T14:59:59Z == 2026-02-28 23:59:59 KST (2025 winter)
      const kstFeb28 = new Date("2026-02-28T14:59:59Z");
      expect(getCurrentSeasonBucket(kstFeb28)).toEqual({
        year: 2025,
        season: "winter",
        key: "2025-winter",
      });
      expect(getPreviousSeasonBucket(kstFeb28)).toEqual({
        year: 2025,
        season: "autumn",
        key: "2025-autumn",
      });
    });
  });

  describe("parseSeasonRecapKey", () => {
    it("parses valid keys and rejects invalid ones", () => {
      expect(parseSeasonRecapKey("2025-winter")).toEqual({
        year: 2025,
        season: "winter",
        key: "2025-winter",
      });
      expect(parseSeasonRecapKey("2026-spring")).toEqual({
        year: 2026,
        season: "spring",
        key: "2026-spring",
      });
      expect(parseSeasonRecapKey(null)).toBeNull();
      expect(parseSeasonRecapKey("2026-timeless")).toBeNull();
      expect(parseSeasonRecapKey("26-spring")).toBeNull();
    });
  });

  describe("resolveSpineWidthPx", () => {
    it("maps page counts to expected spine width tiers", () => {
      expect(resolveSpineWidthPx(0)).toBe(46);
      expect(resolveSpineWidthPx(-10)).toBe(46);
      expect(resolveSpineWidthPx(180)).toBe(36);
      expect(resolveSpineWidthPx(181)).toBe(46);
      expect(resolveSpineWidthPx(350)).toBe(46);
      expect(resolveSpineWidthPx(351)).toBe(56);
      expect(resolveSpineWidthPx(550)).toBe(56);
      expect(resolveSpineWidthPx(551)).toBe(64);
    });
  });

  describe("computeSeasonalRecapData", () => {
    it("excludes non-completed books and null end_date, computes metrics and sorting", () => {
      const books: UserBookWithInfo[] = [
        makeBook({
          id: "b2",
          title: "책 10",
          end_date: "2026-01-10",
          start_date: "2026-01-08",
          page_count: 520,
          rating: 5,
          kdc_code: "800",
        }),
        makeBook({
          id: "b1",
          title: "책 2",
          end_date: "2026-01-10",
          start_date: "2026-01-01",
          page_count: 150,
          rating: 4,
          kdc_code: "800",
        }),
        makeBook({
          id: "b3",
          title: "이전 완독",
          end_date: "2025-12-20",
          page_count: 300,
          rating: null,
          kdc_code: "900",
        }),
        makeBook({
          id: "ignored-reading",
          status: "reading",
          end_date: "2026-01-12",
        }),
        makeBook({
          id: "ignored-no-date",
          status: "completed",
          end_date: null,
        }),
      ];

      const now = new Date("2026-03-05T03:00:00Z"); // 2026-03-05 KST -> spring
      const data = computeSeasonalRecapData(books, now);

      expect(data.currentSeasonKey).toBe("2026-spring");
      expect(data.previousSeasonKey).toBe("2025-winter");
      expect(data.defaultSeasonKey).toBe("2025-winter");
      expect(data.latestNonEmptyKey).toBe("2025-winter");

      const winter = data.getBucket(2025, "winter");
      expect(winter.label).toBe("2025 겨울");
      expect(winter.rangeLabel).toBe("2025.12 ~ 2026.02");
      expect(winter.isCurrent).toBe(false);
      expect(winter.books.map((b) => b.userBook.id)).toEqual([
        "b3",
        "b1",
        "b2",
      ]);
      expect(winter.totalPages).toBe(970);
      expect(winter.averageRating).toBe(4.5);
      expect(winter.topGenre).toBe("문학");

      const b2 = winter.books[2];
      expect(b2.stayDays).toBe(3);
      expect(b2.spineWidthPx).toBe(56);
      expect(b2.spineToneIndex).toBeGreaterThanOrEqual(0);
      expect(b2.spineToneIndex).toBeLessThanOrEqual(4);
      expect(b2.badges.map((badge) => badge.code)).toEqual([
        "LONG",
        "EXP",
        "BEST",
      ]);

      const emptySpring = data.getBucket(2026, "spring");
      expect(emptySpring.books).toHaveLength(0);
      expect(emptySpring.isCurrent).toBe(true);
      expect(emptySpring.rangeLabel).toBe("2026.03 ~ 2026.05");
    });

    it("resolves defaultSeasonKey priority: previous -> current -> latestNonEmpty -> current", () => {
      const now = new Date("2026-06-10T03:00:00Z"); // current: 2026-summer, prev: 2026-spring

      // 1) current only
      const currentOnly = computeSeasonalRecapData(
        [makeBook({ id: "c1", end_date: "2026-06-05" })],
        now,
      );
      expect(currentOnly.defaultSeasonKey).toBe("2026-summer");

      // 2) older non-empty only
      const olderOnly = computeSeasonalRecapData(
        [makeBook({ id: "o1", end_date: "2025-10-05" })],
        now,
      );
      expect(olderOnly.defaultSeasonKey).toBe("2025-autumn");

      // 3) completely empty
      const empty = computeSeasonalRecapData([], now);
      expect(empty.latestNonEmptyKey).toBeNull();
      expect(empty.defaultSeasonKey).toBe("2026-summer");
    });
  });

  describe("getActiveRecapBannerInfo", () => {
    const winterBook = makeBook({
      id: "w1",
      end_date: "2026-01-20",
      page_count: 320,
      rating: 5,
    });
    const autumnBook = makeBook({
      id: "a1",
      end_date: "2026-10-20",
      page_count: 400,
      rating: 4,
    });

    it("returns banner info on KST 3/1..3/14 and 12/1..12/14 when previous season has books", () => {
      // KST 2026-03-01 00:00
      const mar1 = getActiveRecapBannerInfo(
        [winterBook],
        new Date("2026-02-28T15:00:00Z"),
      );
      expect(mar1).toEqual({
        seasonKey: "2025-winter",
        label: "2025 겨울",
        season: "winter",
        bookCount: 1,
        totalPages: 320,
        averageRating: 5,
      });

      // KST 2026-03-14 23:59
      const mar14 = getActiveRecapBannerInfo(
        [winterBook],
        new Date("2026-03-14T14:59:59Z"),
      );
      expect(mar14?.seasonKey).toBe("2025-winter");

      // KST 2026-12-14 23:59
      const dec14 = getActiveRecapBannerInfo(
        [autumnBook],
        new Date("2026-12-14T14:59:59Z"),
      );
      expect(dec14).toEqual({
        seasonKey: "2026-autumn",
        label: "2026 가을",
        season: "autumn",
        bookCount: 1,
        totalPages: 400,
        averageRating: 4,
      });
    });

    it("returns null outside the 1..14 window or when previous season is empty", () => {
      // KST 2026-03-15 00:00
      expect(
        getActiveRecapBannerInfo(
          [winterBook],
          new Date("2026-03-14T15:00:00Z"),
        ),
      ).toBeNull();

      // KST 2026-12-15 00:00
      expect(
        getActiveRecapBannerInfo(
          [autumnBook],
          new Date("2026-12-14T15:00:00Z"),
        ),
      ).toBeNull();

      // KST 2026-04-05 (not a season boundary month)
      expect(
        getActiveRecapBannerInfo(
          [winterBook],
          new Date("2026-04-05T03:00:00Z"),
        ),
      ).toBeNull();

      // Active date window but previous season has 0 books
      expect(
        getActiveRecapBannerInfo([], new Date("2026-03-05T03:00:00Z")),
      ).toBeNull();
    });
  });

  describe("recapBannerStorage", () => {
    const store = new Map<string, string>();

    beforeEach(() => {
      store.clear();
      vi.stubGlobal("window", {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
        },
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("persists and reads dismissed state by seasonKey", () => {
      expect(isRecapBannerDismissed("2025-winter")).toBe(false);
      dismissRecapBanner("2025-winter");
      expect(isRecapBannerDismissed("2025-winter")).toBe(true);
      expect(store.get("booklog:recapBannerDismissed:v1:2025-winter")).toBe(
        "1",
      );
      expect(isRecapBannerDismissed("2026-spring")).toBe(false);
    });

    it("fails safely when localStorage throws", () => {
      vi.stubGlobal("window", {
        localStorage: {
          getItem: () => {
            throw new Error("blocked");
          },
          setItem: () => {
            throw new Error("blocked");
          },
        },
      });

      expect(() => dismissRecapBanner("2025-winter")).not.toThrow();
      expect(isRecapBannerDismissed("2025-winter")).toBe(false);
    });
  });
});
