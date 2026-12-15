import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearPageCountCache,
  extractIsbnCandidates,
  getPageCountCacheStats,
  isbn10To13,
  lookupPageCountByIsbn,
  parsePageCountString,
} from "../../apps/backend/pageCountLookup.js";
import { resetApiMetrics } from "../../apps/backend/apiMetricsStore.js";

describe("pageCountLookup", () => {
  const originalFetch = globalThis.fetch;
  const originalNlKey = process.env.NL_SEOJI_API_KEY;
  const originalGoogleKey = process.env.GOOGLE_BOOKS_API_KEY;

  beforeEach(() => {
    clearPageCountCache();
    resetApiMetrics();
    delete process.env.NL_SEOJI_API_KEY;
    delete process.env.GOOGLE_BOOKS_API_KEY;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalNlKey === undefined) delete process.env.NL_SEOJI_API_KEY;
    else process.env.NL_SEOJI_API_KEY = originalNlKey;
    if (originalGoogleKey === undefined)
      delete process.env.GOOGLE_BOOKS_API_KEY;
    else process.env.GOOGLE_BOOKS_API_KEY = originalGoogleKey;
    vi.restoreAllMocks();
  });

  describe("parsePageCountString", () => {
    it("표준 숫자 및 비정형 쪽수 문자열에서 총 페이지 수를 파싱한다", () => {
      expect(parsePageCountString(320)).toBe(320);
      expect(parsePageCountString("312 p.")).toBe(312);
      expect(parsePageCountString("xiv, 420쪽")).toBe(420);
      expect(parsePageCountString("1책(280p)")).toBe(280);
      expect(parsePageCountString("350 pages")).toBe(350);
      expect(parsePageCountString("312")).toBe(312);
    });

    it("판형/권수/범위 외 이상치 및 빈 값은 null을 반환한다", () => {
      expect(parsePageCountString("5")).toBeNull();
      expect(parsePageCountString("99999")).toBeNull();
      expect(parsePageCountString("25cm")).toBeNull();
      expect(parsePageCountString("3권")).toBeNull();
      expect(parsePageCountString("")).toBeNull();
      expect(parsePageCountString(null)).toBeNull();
      expect(parsePageCountString("12권; 21cm")).toBeNull();
    });
  });

  describe("ISBN 정규화 및 변환", () => {
    it("유효한 ISBN-10을 ISBN-13으로 변환한다", () => {
      expect(isbn10To13("8937460777")).toBe("9788937460777");
      expect(isbn10To13("89-374-6077-7")).toBe("9788937460777");
      expect(isbn10To13("12345")).toBe("");
    });

    it("기본·보조 ISBN에서 하이픈을 제거하고 중복 없는 13자리 후보를 반환한다", () => {
      expect(
        extractIsbnCandidates("978-89-374-6077-7 8937460777", [
          "9788937460777",
          "9791168340770",
        ]),
      ).toEqual(["9788937460777", "9791168340770"]);
    });
  });

  describe("lookupPageCountByIsbn Waterfall 및 캐시", () => {
    it("국내 ISBN이고 NL_SEOJI_API_KEY가 있으면 국립중앙도서관을 1순위로 조회한다", async () => {
      process.env.NL_SEOJI_API_KEY = "nl-test-key";
      const calledUrls: string[] = [];

      globalThis.fetch = vi.fn(async (input) => {
        const urlStr = input.toString();
        calledUrls.push(urlStr);
        return new Response(
          JSON.stringify({
            docs: [{ PAGE: "xiv, 344 p." }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      const result = await lookupPageCountByIsbn("9788937460777");
      expect(result).toEqual({
        pageCount: 344,
        source: "nl_seoji",
        isbn13: "9788937460777",
      });
      expect(calledUrls).toHaveLength(1);
      expect(calledUrls[0]).toContain("nl.go.kr/seoji/SearchApi.do");
      expect(calledUrls[0]).toContain("isbn=9788937460777");
    });

    it("국내 ISBN이어도 NL_SEOJI_API_KEY가 없으면 Google Books로 폴백한다", async () => {
      process.env.GOOGLE_BOOKS_API_KEY = "gbooks-test-key";
      const calledUrls: string[] = [];

      globalThis.fetch = vi.fn(async (input) => {
        const urlStr = input.toString();
        calledUrls.push(urlStr);
        return new Response(
          JSON.stringify({
            items: [
              {
                volumeInfo: {
                  pageCount: 368,
                  industryIdentifiers: [
                    { type: "ISBN_13", identifier: "9788937460777" },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      const result = await lookupPageCountByIsbn("9788937460777");
      expect(result).toEqual({
        pageCount: 368,
        source: "google_books",
        isbn13: "9788937460777",
      });
      expect(calledUrls).toHaveLength(1);
      expect(calledUrls[0]).toContain("googleapis.com/books/v1/volumes");
      expect(calledUrls[0]).toContain("key=gbooks-test-key");
    });

    it("해외 ISBN은 Google Books → Open Library 순으로 폴백 조회한다", async () => {
      const calledUrls: string[] = [];

      globalThis.fetch = vi.fn(async (input) => {
        const urlStr = input.toString();
        calledUrls.push(urlStr);
        if (urlStr.includes("googleapis.com")) {
          return new Response(JSON.stringify({ items: [] }), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ number_of_pages: 416 }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }) as typeof fetch;

      const result = await lookupPageCountByIsbn("9780141036144");
      expect(result).toEqual({
        pageCount: 416,
        source: "open_library",
        isbn13: "9780141036144",
      });
      expect(calledUrls).toHaveLength(2);
      expect(calledUrls[0]).toContain("googleapis.com");
      expect(calledUrls[1]).toContain(
        "openlibrary.org/isbn/9780141036144.json",
      );
    });

    it("동일 ISBN 2회 호출 시 인메모리 캐시를 사용해 외부 fetch를 재호출하지 않는다", async () => {
      let fetchCount = 0;
      globalThis.fetch = vi.fn(async () => {
        fetchCount += 1;
        return new Response(
          JSON.stringify({
            items: [{ volumeInfo: { pageCount: 290 } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }) as typeof fetch;

      const first = await lookupPageCountByIsbn("9780141036144");
      const second = await lookupPageCountByIsbn("9780141036144");

      expect(first).toEqual({
        pageCount: 290,
        source: "google_books",
        isbn13: "9780141036144",
      });
      expect(second).toEqual(first);
      expect(fetchCount).toBe(1);
      expect(getPageCountCacheStats().size).toBe(1);
    });

    it("모든 소스에서 찾지 못하면 네거티브 캐시 후 null을 반환한다", async () => {
      let fetchCount = 0;
      globalThis.fetch = vi.fn(async () => {
        fetchCount += 1;
        return new Response(JSON.stringify({}), {
          status: 404,
          headers: { "content-type": "application/json" },
        });
      }) as typeof fetch;

      const first = await lookupPageCountByIsbn("9780141036144");
      const second = await lookupPageCountByIsbn("9780141036144");

      expect(first).toBeNull();
      expect(second).toBeNull();
      expect(fetchCount).toBe(2); // 1회차 Google Books + Open Library, 2회차 캐시 히트
    });
  });
});
