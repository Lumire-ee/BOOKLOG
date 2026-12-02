import type { SearchBook, SearchOptions } from "../lib/types";
import { searchKakaoBooks } from "./kakaoBookApi";
import { searchGoogleBooks } from "./googleBookApi";
import { filterLowQuality } from "../lib/filters";
import { mergeBooks } from "../lib/merge";
import { groupByBaseTitle } from "../lib/edition";
import { sortBooksByRelevance } from "../lib/relevance";

const DEFAULT_MAX_RESULTS = 15;
const MIN_KAKAO_RESULTS_TO_SUPPRESS_GOOGLE_NOISE = 5;
const KOREAN_CHAR_REGEX = /[가-힣]/;
const LATIN_ONLY_QUERY_REGEX = /^[a-zA-Z\s.'-]+$/;

function isAbortError(reason: unknown): boolean {
  return reason instanceof DOMException && reason.name === "AbortError";
}

function hasKoreanMeta(book: SearchBook): boolean {
  return (
    KOREAN_CHAR_REGEX.test(book.title || "") ||
    KOREAN_CHAR_REGEX.test(book.author || "") ||
    KOREAN_CHAR_REGEX.test(book.publisher || "")
  );
}

export async function searchCombinedBooks(
  query: string,
  options?: SearchOptions & { signal?: AbortSignal },
): Promise<SearchBook[]> {
  if (!query || !query.trim()) {
    throw new Error("Search query is empty.");
  }

  const [kakaoResult, googleResult] = await Promise.allSettled([
    searchKakaoBooks(query, options?.signal),
    searchGoogleBooks(query, options?.signal),
  ]);

  if (
    (kakaoResult.status === "rejected" && isAbortError(kakaoResult.reason)) ||
    (googleResult.status === "rejected" && isAbortError(googleResult.reason))
  ) {
    throw new DOMException("Book search aborted", "AbortError");
  }

  const allBooks: SearchBook[] = [];

  if (kakaoResult.status === "fulfilled") {
    if (import.meta.env.DEV) {
      console.log(
        `[통합 검색] 카카오 도서: ${kakaoResult.value.length}건 수신 완료`,
      );
    }
    allBooks.push(
      ...kakaoResult.value.map((book, index) => ({
        ...book,
        sourceRank: index,
      })),
    );
  } else {
    console.error("[통합 검색] 카카오 도서 검색 실패:", kakaoResult.reason);
  }

  if (googleResult.status === "fulfilled") {
    if (import.meta.env.DEV) {
      console.log(
        `[통합 검색] 구글 도서: ${googleResult.value.length}건 수신 완료`,
      );
    }
    allBooks.push(
      ...googleResult.value.map((book, index) => ({
        ...book,
        sourceRank: index,
      })),
    );
  } else {
    console.error("[통합 검색] 구글 도서 검색 실패:", googleResult.reason);
  }

  if (
    kakaoResult.status === "rejected" &&
    googleResult.status === "rejected"
  ) {
    throw new Error("도서 검색 서비스에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.");
  }

  const merged = mergeBooks(allBooks);
  const qualityFiltered = filterLowQuality(merged);

  const kakaoCount = qualityFiltered.filter((b) => b.source === "kakao").length;
  const isLatinOnlyQuery = LATIN_ONLY_QUERY_REGEX.test(query.trim());

  const noiseFiltered = options?.includeVariants
    ? qualityFiltered
    : qualityFiltered.filter((book) => {
        // 카카오 한국어 결과가 충분하면 표지 없거나 비한글인 구글 북스 결과는 기본 목록에서 제외
        // (이미 mergeBooks 단계에서 pageCount 보강은 완료됨)
        if (
          book.source === "google" &&
          kakaoCount >= MIN_KAKAO_RESULTS_TO_SUPPRESS_GOOGLE_NOISE &&
          !isLatinOnlyQuery &&
          (!book.image?.trim() || !hasKoreanMeta(book))
        ) {
          return false;
        }
        return true;
      });

  const baseResults = options?.includeVariants
    ? noiseFiltered
    : groupByBaseTitle(noiseFiltered);

  const sorted = sortBooksByRelevance(baseResults, query);

  if (options?.includeVariants) {
    return sorted;
  }

  // 표지 있는 도서가 충분하면 표지 없는 저품질 도서는 기본 목록에서 숨김
  const withImage = sorted.filter((book) => Boolean(book.image?.trim()));
  const primaryResults = withImage.length >= 3 ? withImage : sorted;

  return primaryResults.slice(0, DEFAULT_MAX_RESULTS);
}
