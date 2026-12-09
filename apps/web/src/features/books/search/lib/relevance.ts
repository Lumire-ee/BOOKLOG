import type { SearchBook } from "./types";
import { normalizeCompactText, normalizeText } from "./normalize";
import { hasVariantKeyword, isSetBook } from "./edition";
import { qualityScore } from "./merge";

const SHORT_QUERY_NOISE_REGEX =
  /(?:EBS|수능특강|교과서|기출|모의고사|변형문제)/i;
const COMPANION_BOOK_REGEX =
  /(?:가이드북|가이드|해설서|해설|퀴즈|컬러링|색칠|워크북|필사|요약본|다이제스트|만화|코믹스|사전|백과)/i;
const ENGLISH_EDITION_REGEX =
  /(영문판|영어판|영어원서|원서|english\s*edition|\benglish\b)/i;
const KOREAN_CHAR_REGEX = /[가-힣]/;
const LATIN_ONLY_QUERY_REGEX = /^[a-zA-Z\s.'-]+$/;

const VOLUME_PATTERNS: readonly RegExp[] = [
  /(?:제\s*|시리즈\s*)(\d+)(?:\s*권|\s*부|\s*편|\b)/i,
  /(?:^|[^\w가-힣])(\d+)(?:\s*권|\s*부|\s*편)/i,
  /(?:^|\s)(?:\d+|\D+)\s*(\d+)(?:\s*[:.,\-[(]|$)/,
];

interface PreparedQuery {
  rawQuery: string;
  compactQuery: string;
  isLatinOnlyQuery: boolean;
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
    rawQuery: trimmedQuery,
    compactQuery,
    isLatinOnlyQuery: LATIN_ONLY_QUERY_REGEX.test(trimmedQuery),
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

function isAuthorMatched(
  author: string,
  compactQuery: string,
): "exact" | "boundary" | "none" {
  const compactAuthor = normalizeCompactText(author);
  if (!compactAuthor || !compactQuery) return "none";
  if (compactAuthor === compactQuery) return "exact";

  // 쉼표/공백으로 구분된 개별 저자 토큰 단위로 매칭 ("듄4"가 "듄45"에 오매칭되는 것 방지)
  const authorTokens = author
    .split(/[,/·()]+/)
    .map((token) => normalizeCompactText(token))
    .filter(Boolean);

  if (authorTokens.some((token) => token === compactQuery)) {
    return "exact";
  }

  // 쿼리가 숫자로 끝날 때 바로 뒤에 다른 숫자가 붙는 저자명("듄4" -> "듄45") 차단
  const endsWithDigit = /\d$/.test(compactQuery);
  if (endsWithDigit) {
    const safePattern = new RegExp(`${escapeRegExp(compactQuery)}(?!\\d)`, "i");
    return safePattern.test(compactAuthor) ? "boundary" : "none";
  }

  return compactAuthor.includes(compactQuery) ? "boundary" : "none";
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
  const authorMatch = isAuthorMatched(author, compactQuery);

  // 1. 제목과 저자 어디에도 검색어가 유효하게 포함되어 있지 않은 경우
  if (!compactTitle.includes(compactQuery) && authorMatch === "none") {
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
  const { compactQuery, prefixRegex, wordBoundaryRegex } = prepared;

  let score = 0;

  // 1. 제목 일치도 점수 (공백 유무 무관하게 "듄4" <-> "듄 4: ..." 접두 일치 인정)
  const startsWithCompact =
    compactTitle.startsWith(compactQuery) &&
    (!/\d$/.test(compactQuery) ||
      !/^\d/.test(compactTitle.slice(compactQuery.length)));

  if (compactTitle === compactQuery) {
    score += 1000;
  } else if (prefixRegex.test(title) || startsWithCompact) {
    score += 650;
  } else if (wordBoundaryRegex.test(title)) {
    score += 350;
  } else if (compactTitle.includes(compactQuery)) {
    score += 220;
  }

  // 2. 저자 매칭 점수 (토큰 정확 일치 우선, "듄4" -> "듄45" 오매칭 차단)
  const authorMatch = isAuthorMatched(author, compactQuery);
  if (authorMatch === "exact") {
    score += 260;
  } else if (authorMatch === "boundary") {
    score += 140;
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

  // 4. 카카오 원본 정확도(인기도) 순위 및 소스 가산점
  if (book.source === "kakao") {
    score += 60;
    if (typeof book.sourceRank === "number") {
      score += Math.max(0, 100 - book.sourceRank * 3);
    }
  } else if (typeof book.sourceRank === "number") {
    score += Math.max(0, 20 - book.sourceRank);
  }

  // 5. 표지 이미지 유무 (사진 있는 정식 도서 최우선, 사진 없음 최하단 후순위)
  if (book.image?.trim()) {
    score += 80;
  } else {
    score -= 180;
  }

  // 6. 한국어 메타데이터 우선 & 영문/외국어 판본 후순위
  const hasKoreanMeta =
    KOREAN_CHAR_REGEX.test(title) ||
    KOREAN_CHAR_REGEX.test(author) ||
    KOREAN_CHAR_REGEX.test(book.publisher || "");
  const isEnglishEdition = ENGLISH_EDITION_REGEX.test(title) || !hasKoreanMeta;

  if (!prepared.isLatinOnlyQuery) {
    if (hasKoreanMeta) {
      score += 40;
    }
    if (isEnglishEdition) {
      score -= 120;
    }
  }

  // 7. 파생 판본(양장본·리커버·기념판·큰글자·전자책 등) 후순위 감점
  if (hasVariantKeyword(title)) {
    score -= 60;
  }

  // 8. 파생 부가 도서(가이드북·해설서·퀴즈·만화 등) 후순위 감점 (검색어에 직접 포함된 경우 제외)
  if (
    COMPANION_BOOK_REGEX.test(title) &&
    !COMPANION_BOOK_REGEX.test(prepared.rawQuery)
  ) {
    score -= 80;
  }

  // 9. 기본 메타데이터 품질 가산점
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
