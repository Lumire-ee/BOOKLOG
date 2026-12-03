import { describe, it } from "vitest";
import assert from "node:assert/strict";

import type { SearchBook } from "@/features/books/search/lib/types";
import {
  calculateRelevanceScore,
  isIrrelevantBook,
  sortBooksByRelevance,
} from "@/features/books/search/lib/relevance";
import {
  baseTitleKey,
  groupByBaseTitle,
} from "@/features/books/search/lib/edition";
import {
  enrichPageCounts,
  mergeBooks,
} from "@/features/books/search/lib/merge";

function createBook(overrides: Partial<SearchBook> = {}): SearchBook {
  return {
    title: "테스트 도서",
    author: "테스트 저자",
    image: "https://example.com/cover.jpg",
    publisher: "테스트출판사",
    isbn: "9788937460777",
    source: "kakao",
    sourceRank: 1,
    ...overrides,
  };
}

describe("검색 판본 그룹화 (edition.ts - groupByBaseTitle)", () => {
  it('"1984" 검색 시 민음사·펭귄클래식 등 서로 다른 출판사 판본은 모두 보존된다', () => {
    const books: SearchBook[] = [
      createBook({
        title: "1984",
        author: "조지 오웰",
        publisher: "민음사",
        isbn: "9788937460777",
      }),
      createBook({
        title: "1984",
        author: "조지 오웰",
        publisher: "펭귄클래식",
        isbn: "9788901123456",
      }),
      createBook({
        title: "1984",
        author: "조지 오웰",
        publisher: "열린책들",
        isbn: "9788932912345",
      }),
    ];

    const grouped = groupByBaseTitle(books);
    assert.equal(grouped.length, 3);
    assert.deepEqual(grouped.map((b) => b.publisher).sort(), [
      "민음사",
      "열린책들",
      "펭귄클래식",
    ]);
    assert.notEqual(baseTitleKey(books[0]), baseTitleKey(books[1]));
  });

  it("같은 출판사 중복(일반판 vs 양장본, 표지 없음)은 통합되며 표지 있는 일반판이 대표로 선정된다", () => {
    const hardcover = createBook({
      title: "1984 (양장본)",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "9788937460778",
      image: "https://example.com/hardcover.jpg",
      sourceRank: 1,
    });
    const noImageStandard = createBook({
      title: "1984",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "9788937460779",
      image: "",
      sourceRank: 2,
    });
    const standardWithCover = createBook({
      title: "1984",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "9788937460777",
      image: "https://example.com/standard.jpg",
      sourceRank: 3,
    });

    const grouped = groupByBaseTitle([
      hardcover,
      noImageStandard,
      standardWithCover,
    ]);

    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].title, "1984");
    assert.equal(grouped[0].image, "https://example.com/standard.jpg");
    assert.equal(grouped[0].isbn, "9788937460777");
  });

  it("대표로 선정된 판본에 pageCount가 없으면 동일 그룹 내 다른 판본의 pageCount를 보강한다", () => {
    const standardNoPage = createBook({
      title: "1984",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "9788937460777",
      image: "https://example.com/standard.jpg",
      pageCount: undefined,
    });
    const hardcoverWithPage = createBook({
      title: "1984 (리커버 양장본)",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "9788937460778",
      image: "https://example.com/hardcover.jpg",
      pageCount: 448,
    });

    const grouped = groupByBaseTitle([hardcoverWithPage, standardNoPage]);
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0].title, "1984");
    assert.equal(grouped[0].pageCount, 448);
  });
});

describe("검색 관련도 및 정렬 (relevance.ts)", () => {
  it('"듄4" 검색 시 "듄 4: 듄의 신황제"가 최상단에 오고 저자 "듄45"의 무관 도서는 차단된다', () => {
    const dune4 = createBook({
      title: "듄 4: 듄의 신황제",
      author: "프랭크 허버트",
      publisher: "황금가지",
      isbn: "9788960179844",
      sourceRank: 3,
    });
    const dune4Mention = createBook({
      title: "SF 걸작선: 듄4 분석",
      author: "홍길동",
      publisher: "문학출판",
      isbn: "9788960179999",
      sourceRank: 1,
    });
    const falseAuthorMatch = createBook({
      title: "깡으로 싸우는 검사. 4",
      author: "듄45",
      publisher: "판타지북스",
      isbn: "9788911111111",
      sourceRank: 0,
    });

    assert.equal(isIrrelevantBook(falseAuthorMatch, "듄4"), true);
    assert.equal(calculateRelevanceScore(falseAuthorMatch, "듄4"), -999);
    assert.equal(isIrrelevantBook(dune4, "듄4"), false);

    const sorted = sortBooksByRelevance(
      [falseAuthorMatch, dune4Mention, dune4],
      "듄4",
    );

    assert.equal(sorted.length, 2);
    assert.equal(sorted[0].title, "듄 4: 듄의 신황제");
    assert.ok(
      !sorted.some((b) => b.author === "듄45"),
      '저자 "듄45"의 도서는 결과에 포함되지 않아야 한다',
    );
  });

  it("4단계 티어드 정렬: 한국어 정식 일반판 > 양장/리커버 파생 판본 > 영문판 > 표지 사진 없음", () => {
    const koreanStandard = createBook({
      title: "사피엔스: 유인원에서 사이보그까지",
      author: "유발 하라리",
      publisher: "김영사",
      image: "https://example.com/ko-standard.jpg",
      sourceRank: 5,
    });
    const koreanVariant = createBook({
      title: "사피엔스: 유인원에서 사이보그까지 (리커버 양장본)",
      author: "유발 하라리",
      publisher: "김영사",
      image: "https://example.com/ko-variant.jpg",
      sourceRank: 5,
    });
    const englishEdition = createBook({
      title: "사피엔스: 유인원에서 사이보그까지 (영문판)",
      author: "유발 하라리",
      publisher: "김영사",
      image: "https://example.com/en-edition.jpg",
      sourceRank: 5,
    });
    const noImage = createBook({
      title: "사피엔스: 유인원에서 사이보그까지",
      author: "유발 하라리",
      publisher: "김영사",
      image: "",
      sourceRank: 5,
    });

    const sorted = sortBooksByRelevance(
      [noImage, englishEdition, koreanVariant, koreanStandard],
      "사피엔스",
    );

    assert.deepEqual(
      sorted.map((b) => ({ title: b.title, image: b.image })),
      [
        { title: koreanStandard.title, image: koreanStandard.image },
        { title: koreanVariant.title, image: koreanVariant.image },
        { title: englishEdition.title, image: englishEdition.image },
        { title: noImage.title, image: noImage.image },
      ],
    );
  });

  it("파생 부가 도서(가이드북·해설서·퀴즈)는 검색어에 직접 포함되지 않는 한 본편보다 후순위로 배치된다", () => {
    const mainBook = createBook({
      title: "해리 포터: 마법사의 돌",
      author: "J.K. 롤링",
      publisher: "문학수첩",
      sourceRank: 5,
    });
    const guideBook = createBook({
      title: "해리 포터: 공식 가이드북",
      author: "편집부",
      publisher: "문학수첩",
      sourceRank: 5,
    });
    const commentaryBook = createBook({
      title: "해리 포터: 세계관 해설서",
      author: "편집부",
      publisher: "문학수첩",
      sourceRank: 5,
    });
    const quizBook = createBook({
      title: "해리 포터: 퀴즈 대백과",
      author: "편집부",
      publisher: "문학수첩",
      sourceRank: 5,
    });

    const sortedByMainQuery = sortBooksByRelevance(
      [quizBook, commentaryBook, guideBook, mainBook],
      "해리 포터",
    );
    assert.equal(sortedByMainQuery[0].title, mainBook.title);

    // 검색어에 "가이드북"이 직접 포함된 경우에는 감점 없이 가이드북이 최상단으로 올라온다
    const guideExact = createBook({
      title: "해리 포터 가이드북",
      author: "편집부",
      publisher: "문학수첩",
      sourceRank: 5,
    });
    const sortedByGuideQuery = sortBooksByRelevance(
      [mainBook, guideExact],
      "해리 포터 가이드북",
    );
    assert.equal(sortedByGuideQuery[0].title, "해리 포터 가이드북");
  });
});

describe("메타데이터 병합 및 페이지 수 교차 주입 (merge.ts)", () => {
  it("enrichPageCounts: 구글 북스의 pageCount가 동일 ISBN 카카오 도서에 교차 주입된다", () => {
    const kakaoBook = createBook({
      title: "1984",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "978-89-374-6077-7",
      source: "kakao",
      pageCount: undefined,
    });
    const googleBook = createBook({
      title: "1984",
      author: "George Orwell",
      publisher: "민음사",
      isbn: "9788937460777",
      source: "google",
      pageCount: 448,
    });

    const enriched = enrichPageCounts([kakaoBook, googleBook]);
    assert.equal(enriched[0].source, "kakao");
    assert.equal(enriched[0].pageCount, 448);
    assert.equal(enriched[1].pageCount, 448);
  });

  it("mergeBooks: 동일 ISBN 카카오·구글 도서가 병합되며 카카오 정보와 구글 pageCount가 함께 유지된다", () => {
    const kakaoBook = createBook({
      title: "1984",
      author: "조지 오웰",
      publisher: "민음사",
      isbn: "9788937460777",
      image: "https://kakao.example.com/1984.jpg",
      source: "kakao",
      pageCount: undefined,
    });
    const googleBook = createBook({
      title: "1984",
      author: "George Orwell",
      publisher: "Minumsa",
      isbn: "978-89-374-6077-7",
      image: "",
      source: "google",
      pageCount: 448,
    });

    const merged = mergeBooks([kakaoBook, googleBook]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].source, "kakao");
    assert.equal(merged[0].image, "https://kakao.example.com/1984.jpg");
    assert.equal(merged[0].pageCount, 448);
  });

  it("enrichPageCounts: ISBN이 없더라도 정규화된 제목+저자가 일치하면 pageCount가 교차 주입된다", () => {
    const kakaoNoIsbn = createBook({
      title: "어린 왕자",
      author: "생텍쥐페리",
      isbn: undefined,
      source: "kakao",
      pageCount: undefined,
    });
    const googleNoIsbn = createBook({
      title: "어린  왕자",
      author: "생텍쥐페리",
      isbn: undefined,
      source: "google",
      pageCount: 160,
    });

    const enriched = enrichPageCounts([kakaoNoIsbn, googleNoIsbn]);
    assert.equal(enriched[0].pageCount, 160);
  });
});
