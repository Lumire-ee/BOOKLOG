import type { SearchBook, SearchOptions } from "../lib/types";
import { searchKakaoBooks } from "./kakaoBookApi";
import { searchGoogleBooks } from "./googleBookApi";
import { filterLowQuality, filterForeignEditions } from "../lib/filters";
import { mergeBooks } from "../lib/merge";
import { groupByBaseTitle } from "../lib/edition";
import { sortBooksByRelevance } from "../lib/relevance";

function isAbortError(reason: unknown): boolean {
  return reason instanceof DOMException && reason.name === "AbortError";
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
    allBooks.push(...kakaoResult.value);
  } else {
    console.error("[통합 검색] 카카오 도서 검색 실패:", kakaoResult.reason);
  }

  if (googleResult.status === "fulfilled") {
    if (import.meta.env.DEV) {
      console.log(
        `[통합 검색] 구글 도서: ${googleResult.value.length}건 수신 완료`,
      );
    }
    allBooks.push(...googleResult.value);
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
  const localized = filterForeignEditions(
    qualityFiltered,
    query,
    options?.includeVariants,
  );

  const baseResults = options?.includeVariants
    ? localized
    : groupByBaseTitle(localized);

  return sortBooksByRelevance(baseResults, query);
}
