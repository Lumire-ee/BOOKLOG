import type { SearchBook } from "./types";
import { normalizeCompactText, normalizeText } from "./normalize";
import { isSetBook } from "./edition";
import { qualityScore } from "./merge";

const SHORT_QUERY_NOISE_REGEX =
  /(?:EBS|수능특강|교과서|기출|모의고사|변형문제)/i;

const VOLUME_PATTERNS: readonly RegExp[] = [
  /(?:제\s*|시리즈\s*)(\d+)(?:\s*권|\s*부|\s*편|\b)/i,
  /(?:^|[^\w가-힣])(\d+)(?:\s*권|\s*부|\s*편)/i,
  /(?:^|\s)(?:\d+|\D+)\s*(\d+)(?:\s*[:.,\-[(]|$)/,
];

interface PreparedQuery {
  compactQuery: string;
  prefixRegex: RegExp;
  wordBoundaryRegex: RegExp;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function prepareQuery(query: string): PreparedQuery {
  const trimmedQuery = query.trim();
  const compactQuery = normalizeCompactText(trimmedQuery);
  const normalizedQuery = normalizeText(trimmedQuery);

  return {
    compactQuery,
    prefixRegex: new RegExp(
      `^${escapeRegExp(trimmedQuery)}(?:\\s*\\d+|\\s*[:.,\\-\\[(]|\\s*시리즈|\\s*세트|$)`,
      "i",
    ),
    wordBoundaryRegex: new RegExp(
      `(?:^|[^\\w가-힣])${escapeRegExp(normalizedQuery)}(?:[^\\w가-힣]|$)`,
      "i",
    ),
  };
}

function isIrrelevantBookWithPrepared(
  book: SearchBook,
  prepared: PreparedQuery,
): boolean {
  const { compactQuery } = prepared;
  if (!compactQuery) return true;

  const title = book.title?.trim() || "";
  const author = book.author?.trim() || "";
  const compactTitle = normalizeCompactText(title);
  const compactAuthor = normalizeCompactText(author);

  // 1. 제목과 저자 어디에도 검색어가 포함되어 있지 않은 경우 (구글 본문 매칭 등 노이즈 차단)
  if (
    !compactTitle.includes(compactQuery) &&
    !compactAuthor.includes(compactQuery)
  ) {
    return true;
  }

  // 2. 단어 길이가 짧은 쿼리일 때의 수험서/참고서 노이즈 필터링
  if (compactQuery.length <= 3 && SHORT_QUERY_NOISE_REGEX.test(title)) {
    return true;
  }

  return false;
}

/**
 * 수험서, 은어, 엉뚱한 복합어 등 사용자 의도와 무관한 도서인지 판별합니다.
 */
export function isIrrelevantBook(book: SearchBook, query: string): boolean {
  return isIrrelevantBookWithPrepared(book, prepareQuery(query));
}

/**
 * 도서 제목에서 권수(Volume Number)를 추출합니다.
 * 세트 도서는 0, 권수가 없으면 999를 반환합니다.
 */
export function extractVolumeNumber(title: string): number {
  if (isSetBook(title)) {
    return 0; // 세트 도서는 0순위
  }

  // "제 2권", "시리즈 1권", "2권" 등 명시적 권수 패턴 추출
  for (const pattern of VOLUME_PATTERNS) {
    const match = title.match(pattern);
    if (match?.[1]) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > 0 && num < 100) {
        return num;
      }
    }
  }

  return 999;
}

function calculateRelevanceScoreWithPrepared(
  book: SearchBook,
  prepared: PreparedQuery,
): number {
  const title = book.title?.trim() || "";
  const author = book.author?.trim() || "";
  const compactTitle = normalizeCompactText(title);
  const compactAuthor = normalizeCompactText(author);
  const { compactQuery, prefixRegex, wordBoundaryRegex } = prepared;

  let score = 0;

  // 1. 제목 일치도 점수
  if (compactTitle === compactQuery) {
    score += 1000;
  } else if (prefixRegex.test(title)) {
    score += 600;
  } else if (wordBoundaryRegex.test(title)) {
    score += 300;
  } else if (compactTitle.includes(compactQuery)) {
    score += 150;
  }

  // 2. 저자 매칭 점수
  if (compactAuthor.includes(compactQuery)) {
    score += 250;
  }

  // 3. 시리즈 권수 우선순위 가산점 (앞 권 및 세트 우선)
  const vol = extractVolumeNumber(title);
  if (vol === 0) {
    score += 95; // 세트 도서
  } else if (vol >= 1 && vol <= 6) {
    score += 100 - vol * 10; // 1권(+90), 2권(+80), 3권(+70)...
  } else if (vol < 999) {
    score += Math.max(5, 30 - vol);
  }

  // 4. 기본 메타데이터 품질 가산점
  score += qualityScore(book);

  return score;
}

/**
 * 검색어와 도서의 관련도 점수를 계산합니다.
 */
export function calculateRelevanceScore(
  book: SearchBook,
  query: string,
): number {
  const prepared = prepareQuery(query);
  if (isIrrelevantBookWithPrepared(book, prepared)) {
    return -999;
  }

  return calculateRelevanceScoreWithPrepared(book, prepared);
}

/**
 * 도서 목록을 검색어와의 관련도 점수(Relevance) 순으로 정렬합니다.
 */
export function sortBooksByRelevance(
  books: ReadonlyArray<SearchBook>,
  query: string,
): SearchBook[] {
  const prepared = prepareQuery(query);
  if (!prepared.compactQuery) {
    return [];
  }

  return books
    .filter((book) => !isIrrelevantBookWithPrepared(book, prepared))
    .map((book) => ({
      book,
      score: calculateRelevanceScoreWithPrepared(book, prepared),
    }))
    .sort((a, b) => b.score - a.score)
    .map((item) => item.book);
}
