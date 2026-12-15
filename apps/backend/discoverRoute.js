import express from "express";
import { recordExternalApiCall } from "./apiMetricsStore.js";
import {
  readDiscoverDbCache,
  writeDiscoverDbCache,
} from "./discoverCacheStore.js";
import { getSupabaseAdmin } from "./supabaseAdmin.js";
import { requireAuth } from "./middleware/requireAuth.js";
import {
  clearPageCountCache,
  lookupPageCountByIsbn,
} from "./pageCountLookup.js";

export const discoverRoute = express.Router();

const EXTERNAL_TIMEOUT_MS = 3_500;
const EXTERNAL_MAX_ATTEMPTS = 2;
const LIST_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6시간
const GENRE_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24시간
const MAX_CACHE_ENTRIES = 200;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;
const MAX_GENRE_ISBNS = 20;
const MAX_DESCRIPTION_LENGTH = 2000;

const DEMO_NOTICE = "도서관 정보나루 API 승인 대기 중 (샘플 데이터)";

export const KDC_GENRE_MAP = Object.freeze({
  0: "총류",
  1: "철학",
  2: "종교",
  3: "사회과학",
  4: "자연과학",
  5: "기술과학",
  6: "예술",
  7: "언어",
  8: "문학",
  9: "역사",
});

/** @type {Map<string, { expiresAt: number, value: unknown }>} */
const listCache = new Map();

/** @type {Map<string, { expiresAt: number, value: string | null }>} */
const descriptionCache = new Map();

/** @type {Map<string, { expiresAt: number, value: { kdcCode: string, genre: string } | null }>} */
const genreCache = new Map();

export function getDiscoverCacheStats() {
  return {
    discoverSize: listCache.size,
    genreSize: genreCache.size,
  };
}

export function clearDiscoverCache() {
  const cleared =
    listCache.size +
    genreCache.size +
    descriptionCache.size +
    clearPageCountCache();
  listCache.clear();
  genreCache.clear();
  descriptionCache.clear();
  return cleared;
}

function getCached(cache, key) {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCached(cache, key, value, ttlMs) {
  if (cache.size >= MAX_CACHE_ENTRIES && !cache.has(key)) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, {
    expiresAt: Date.now() + ttlMs,
    value,
  });
}

function normalizeKdcFilter(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  return Object.prototype.hasOwnProperty.call(KDC_GENRE_MAP, trimmed)
    ? trimmed
    : "";
}

function parsePageSize(raw) {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(Math.floor(parsed), MAX_PAGE_SIZE);
}

function extractIsbn13(raw) {
  if (typeof raw !== "string") return "";
  const tokens = raw
    .split(/[\s,;]+/)
    .map((token) => token.replace(/[^0-9Xx]/g, ""))
    .filter(Boolean);
  return tokens.find((token) => /^\d{13}$/.test(token)) ?? "";
}

function resolveKdcFromClassNo(classNo, fallbackKdc = "") {
  const text = String(classNo ?? "").trim();
  const match = text.match(/^([0-9])/);
  const code = match ? match[1] : fallbackKdc;
  if (code && Object.prototype.hasOwnProperty.call(KDC_GENRE_MAP, code)) {
    return { kdcCode: code, genre: KDC_GENRE_MAP[code] };
  }
  return null;
}

function cleanAuthor(raw) {
  return String(raw ?? "")
    .replace(/^(지은이|저자|글|그림)\s*[:：]\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getKstDateStringDaysAgo(daysAgo) {
  const now = new Date();
  const kstMs =
    now.getTime() + 9 * 60 * 60 * 1000 - daysAgo * 24 * 60 * 60 * 1000;
  const target = new Date(kstMs);
  const yyyy = target.getUTCFullYear();
  const mm = String(target.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(target.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getYesterdayKstDateString() {
  return getKstDateStringDaysAgo(1);
}

function toArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

// KDC 0~9 전 분야를 포함한 현실적인 한국어 샘플 인기 도서 목록 (15권)
const DEMO_POPULAR_BOOKS = [
  {
    title: "소년이 온다",
    author: "한강",
    publisher: "창비",
    isbn13: "9788936434120",
    image: "",
    kdcCode: "8",
    genre: KDC_GENRE_MAP["8"],
    loanCount: 4820,
  },
  {
    title: "채식주의자",
    author: "한강",
    publisher: "창비",
    isbn13: "9788936434595",
    image: "",
    kdcCode: "8",
    genre: KDC_GENRE_MAP["8"],
    loanCount: 4315,
  },
  {
    title: "모순",
    author: "양귀자",
    publisher: "쓰다",
    isbn13: "9788998441012",
    image: "",
    kdcCode: "8",
    genre: KDC_GENRE_MAP["8"],
    loanCount: 3890,
  },
  {
    title: "불편한 편의점",
    author: "김호연",
    publisher: "나무옆의자",
    isbn13: "9791161571188",
    image: "",
    kdcCode: "8",
    genre: KDC_GENRE_MAP["8"],
    loanCount: 3540,
  },
  {
    title: "마흔에 읽는 쇼펜하우어",
    author: "강용수",
    publisher: "유노북스",
    isbn13: "9791192300818",
    image: "",
    kdcCode: "1",
    genre: KDC_GENRE_MAP["1"],
    loanCount: 3280,
  },
  {
    title: "도둑맞은 집중력",
    author: "요한 하리",
    publisher: "어크로스",
    isbn13: "9791167740984",
    image: "",
    kdcCode: "3",
    genre: KDC_GENRE_MAP["3"],
    loanCount: 3110,
  },
  {
    title: "트렌드 코리아 2026",
    author: "김난도 외",
    publisher: "미래의창",
    isbn13: "9791193866122",
    image: "",
    kdcCode: "3",
    genre: KDC_GENRE_MAP["3"],
    loanCount: 2975,
  },
  {
    title: "코스모스",
    author: "칼 세이건",
    publisher: "사이언스북스",
    isbn13: "9788983711892",
    image: "",
    kdcCode: "4",
    genre: KDC_GENRE_MAP["4"],
    loanCount: 2740,
  },
  {
    title: "물고기는 존재하지 않는다",
    author: "룰루 밀러",
    publisher: "곰출판",
    isbn13: "9791189327156",
    image: "",
    kdcCode: "4",
    genre: KDC_GENRE_MAP["4"],
    loanCount: 2630,
  },
  {
    title: "사피엔스",
    author: "유발 하라리",
    publisher: "김영사",
    isbn13: "9788934972464",
    image: "",
    kdcCode: "9",
    genre: KDC_GENRE_MAP["9"],
    loanCount: 2510,
  },
  {
    title: "총, 균, 쇠",
    author: "재레드 다이아몬드",
    publisher: "김영사",
    isbn13: "9788934942467",
    image: "",
    kdcCode: "9",
    genre: KDC_GENRE_MAP["9"],
    loanCount: 2290,
  },
  {
    title: "혼자 공부하는 컴퓨터 구조+운영체제",
    author: "강민철",
    publisher: "한빛미디어",
    isbn13: "9791162245828",
    image: "",
    kdcCode: "0",
    genre: KDC_GENRE_MAP["0"],
    loanCount: 2140,
  },
  {
    title: "저속노화 식사법",
    author: "정희원",
    publisher: "테이스트북스",
    isbn13: "9791198682550",
    image: "",
    kdcCode: "5",
    genre: KDC_GENRE_MAP["5"],
    loanCount: 2050,
  },
  {
    title: "방구석 미술관",
    author: "조원재",
    publisher: "블랙피쉬",
    isbn13: "9788968331862",
    image: "",
    kdcCode: "6",
    genre: KDC_GENRE_MAP["6"],
    loanCount: 1890,
  },
  {
    title: "어른의 어휘력",
    author: "유선경",
    publisher: "앤의서재",
    isbn13: "9791190665179",
    image: "",
    kdcCode: "7",
    genre: KDC_GENRE_MAP["7"],
    loanCount: 1740,
  },
  {
    title: "기도의 힘",
    author: "팀 켈러",
    publisher: "두란노",
    isbn13: "9788953123168",
    image: "",
    kdcCode: "2",
    genre: KDC_GENRE_MAP["2"],
    loanCount: 1520,
  },
];

// 추천·급상승 샘플 도서 목록 (12권, 다양한 KDC 장르 포함)
const DEMO_RECOMMENDED_BOOKS = [
  {
    title: "작별하지 않는다",
    author: "한강",
    publisher: "문학동네",
    isbn13: "9788954682152",
    image: "",
    kdcCode: "8",
    genre: KDC_GENRE_MAP["8"],
    reason: "최근 도서관 대출 급상승 도서",
  },
  {
    title: "구의 증명",
    author: "최진영",
    publisher: "은행나무",
    isbn13: "9791167372864",
    image: "",
    kdcCode: "8",
    genre: KDC_GENRE_MAP["8"],
    reason: "한국 현대문학 독자 재대출 인기작",
  },
  {
    title: "생각에 관한 생각",
    author: "대니얼 카너먼",
    publisher: "김영사",
    isbn13: "9788934981213",
    image: "",
    kdcCode: "1",
    genre: KDC_GENRE_MAP["1"],
    reason: "인문·심리 분야 스테디셀러 추천",
  },
  {
    title: "정의란 무엇인가",
    author: "마이클 샌델",
    publisher: "와이즈베리",
    isbn13: "9788937834790",
    image: "",
    kdcCode: "3",
    genre: KDC_GENRE_MAP["3"],
    reason: "사회과학 분야 꾸준한 추천 도서",
  },
  {
    title: "돈의 심리학",
    author: "모건 하우절",
    publisher: "인플루엔셜",
    isbn13: "9791191056372",
    image: "",
    kdcCode: "3",
    genre: KDC_GENRE_MAP["3"],
    reason: "경제·금융 입문자 대출 급상승",
  },
  {
    title: "이기적 유전자",
    author: "리처드 도킨스",
    publisher: "을유문화사",
    isbn13: "9788932473901",
    image: "",
    kdcCode: "4",
    genre: KDC_GENRE_MAP["4"],
    reason: "자연과학 고전 핵심 추천 도서",
  },
  {
    title: "클린 코드",
    author: "로버트 C. 마틴",
    publisher: "인사이트",
    isbn13: "9788966260959",
    image: "",
    kdcCode: "0",
    genre: KDC_GENRE_MAP["0"],
    reason: "개발자·IT 분야 필수 추천 도서",
  },
  {
    title: "AI 2041",
    author: "카이푸 리, 천치우판",
    publisher: "한빛비즈",
    isbn13: "9791157845910",
    image: "",
    kdcCode: "5",
    genre: KDC_GENRE_MAP["5"],
    reason: "인공지능·미래기술 분야 급상승",
  },
  {
    title: "난처한 미술 이야기",
    author: "양정무",
    publisher: "사회평론",
    isbn13: "9788964358917",
    image: "",
    kdcCode: "6",
    genre: KDC_GENRE_MAP["6"],
    reason: "예술 교양 입문 인기 시리즈",
  },
  {
    title: "유시민의 글쓰기 특강",
    author: "유시민",
    publisher: "생각의길",
    isbn13: "9788965133520",
    image: "",
    kdcCode: "7",
    genre: KDC_GENRE_MAP["7"],
    reason: "글쓰기·언어 표현 분야 추천",
  },
  {
    title: "나의 문화유산답사기",
    author: "유홍준",
    publisher: "창비",
    isbn13: "9788936472016",
    image: "",
    kdcCode: "9",
    genre: KDC_GENRE_MAP["9"],
    reason: "한국 역사·문화 기행 대표 추천작",
  },
  {
    title: "싯다르타",
    author: "헤르만 헤세",
    publisher: "민음사",
    isbn13: "9788937460708",
    image: "",
    kdcCode: "2",
    genre: KDC_GENRE_MAP["2"],
    reason: "종교·사색 분야 꾸준한 사랑",
  },
];

function buildDemoPopularResponse(kdc, pageSize) {
  const filtered = kdc
    ? DEMO_POPULAR_BOOKS.filter((book) => book.kdcCode === kdc)
    : DEMO_POPULAR_BOOKS;
  const items = filtered.slice(0, pageSize).map((book, index) => ({
    rank: index + 1,
    ...book,
  }));
  return {
    mode: "demo",
    notice: DEMO_NOTICE,
    kdc: kdc || null,
    items,
  };
}

function buildDemoRecommendedResponse(kdc) {
  const filtered = kdc
    ? DEMO_RECOMMENDED_BOOKS.filter((book) => book.kdcCode === kdc)
    : DEMO_RECOMMENDED_BOOKS;
  const items = filtered.map((book, index) => ({
    rank: index + 1,
    ...book,
  }));
  return {
    mode: "demo",
    notice: DEMO_NOTICE,
    kdc: kdc || null,
    items,
  };
}

async function fetchData4LibraryJson(endpoint, params) {
  const url = new URL(`https://data4library.kr/api/${endpoint}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).length > 0) {
      url.searchParams.set(key, String(value));
    }
  }
  url.searchParams.set("format", "json");

  let lastError = null;
  for (let attempt = 1; attempt <= EXTERNAL_MAX_ATTEMPTS; attempt += 1) {
    const startedAt = Date.now();
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
      });
      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        recordExternalApiCall({
          provider: "data4library",
          endpoint,
          ok: false,
          status: response.status,
          latencyMs,
        });
        return { ok: false, reason: `http_${response.status}`, data: null };
      }

      const data = await response.json();
      if (data?.response?.error) {
        recordExternalApiCall({
          provider: "data4library",
          endpoint,
          ok: false,
          status: response.status,
          latencyMs,
        });
        return {
          ok: false,
          reason: String(data.response.errCode || data.response.error),
          data,
        };
      }

      recordExternalApiCall({
        provider: "data4library",
        endpoint,
        ok: true,
        status: response.status,
        latencyMs,
      });
      return { ok: true, reason: null, data };
    } catch (err) {
      lastError = err;
      recordExternalApiCall({
        provider: "data4library",
        endpoint,
        ok: false,
        status: null,
        latencyMs: Date.now() - startedAt,
      });
      if (attempt < EXTERNAL_MAX_ATTEMPTS) {
        continue;
      }
    }
  }

  throw lastError;
}

const POPULAR_POOL_SIZE = 30;

function mapPopularDocs(rawDocs, fallbackKdc = "") {
  const seen = new Set();
  const mapped = [];

  for (let index = 0; index < rawDocs.length; index += 1) {
    const entry = rawDocs[index];
    const doc = entry?.doc ?? entry;
    if (!doc || typeof doc !== "object") continue;

    const title = String(doc.bookname ?? "").trim();
    if (!title) continue;

    const isbn13 = extractIsbn13(String(doc.isbn13 ?? ""));
    const dedupeKey = isbn13 || title.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const mappedKdc = resolveKdcFromClassNo(doc.class_no, fallbackKdc);
    const rankNum = Number(doc.ranking);
    const loanNum = Number(doc.loan_count);

    mapped.push({
      rank: Number.isFinite(rankNum) && rankNum > 0 ? rankNum : index + 1,
      title,
      author: cleanAuthor(doc.authors),
      publisher: String(doc.publisher ?? "").trim(),
      isbn13,
      image: String(doc.bookImageURL ?? "").trim(),
      kdcCode: mappedKdc?.kdcCode ?? "",
      genre: mappedKdc?.genre ?? "기타",
      loanCount: Number.isFinite(loanNum) && loanNum >= 0 ? loanNum : 0,
    });
  }

  return mapped;
}

function mapRecommendedDocs(rawDocs, defaultReason) {
  const seen = new Set();
  const result = [];

  for (const doc of rawDocs) {
    if (!doc || typeof doc !== "object") continue;
    const title = String(doc.bookname ?? "").trim();
    if (!title) continue;

    const isbn13 = extractIsbn13(String(doc.isbn13 ?? ""));
    const dedupeKey = isbn13 || title.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const mappedKdc = resolveKdcFromClassNo(doc.class_no);
    const diff = Number(doc.difference);
    const reason =
      Number.isFinite(diff) && diff > 0
        ? `대출 순위 ${diff}계단 급상승`
        : defaultReason;

    result.push({
      title,
      author: cleanAuthor(doc.authors),
      publisher: String(doc.publisher ?? "").trim(),
      isbn13,
      image: String(doc.bookImageURL ?? "").trim(),
      kdcCode: mappedKdc?.kdcCode ?? "",
      genre: mappedKdc?.genre ?? "기타",
      reason,
    });
  }

  return result;
}

const WARMUP_INTERVAL_MS = 3_000;
const KDC_CODES = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
let warmupInProgressDate = null;
let lastWarmedDate = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolveWithTwoTierCache({ cacheKey, endpoint, fetcher }) {
  const targetDate = getYesterdayKstDateString();

  // 1단: 인메모리 캐시
  const mem = getCached(listCache, cacheKey);
  if (Array.isArray(mem) && mem.length > 0) {
    recordExternalApiCall({ provider: "data4library", endpoint, cached: true });
    return mem;
  }

  // 2단: Supabase discover_cache 일일 DB 캐시 (Fresh 또는 Stale-While-Revalidate)
  const dbEntry = await readDiscoverDbCache(cacheKey);
  if (dbEntry && dbEntry.items.length > 0) {
    setCached(listCache, cacheKey, dbEntry.items, LIST_CACHE_TTL_MS);
    recordExternalApiCall({ provider: "data4library", endpoint, cached: true });
    if (dbEntry.dataDate !== targetDate) {
      // 어제 이전 데이터라도 50ms 내 즉시 반환하고, 백그라운드에서 오늘 데이터 갱신
      void scheduleDiscoverWarmup();
    }
    return dbEntry.items;
  }

  // 3단: 외부 정보나루 API 호출
  const freshItems = await fetcher(targetDate);
  if (Array.isArray(freshItems) && freshItems.length > 0) {
    setCached(listCache, cacheKey, freshItems, LIST_CACHE_TTL_MS);
    void writeDiscoverDbCache(cacheKey, targetDate, freshItems);
  }
  return freshItems;
}

async function fetchPopularAllFromApi(authKey, targetDate) {
  const result = await fetchData4LibraryJson("loanItemSrch", {
    authKey,
    startDt: getKstDateStringDaysAgo(30),
    endDt: targetDate,
    pageNo: 1,
    pageSize: POPULAR_POOL_SIZE,
  });
  if (!result.ok) return null;
  return mapPopularDocs(toArray(result.data?.response?.docs));
}

async function fetchPopularByKdcFromApi(authKey, kdc, targetDate) {
  const result = await fetchData4LibraryJson("loanItemSrch", {
    authKey,
    kdc,
    startDt: getKstDateStringDaysAgo(30),
    endDt: targetDate,
    pageNo: 1,
    pageSize: 20,
  });
  if (!result.ok) return null;
  return mapPopularDocs(toArray(result.data?.response?.docs), kdc);
}

async function fetchHotTrendFromApi(authKey, targetDate) {
  const result = await fetchData4LibraryJson("hotTrend", {
    authKey,
    searchDt: targetDate,
  });
  if (!result.ok) return null;
  const rawDocs = [];
  const results = toArray(result.data?.response?.results);
  for (const group of results) {
    const inner = group?.result ?? group;
    const docs = toArray(inner?.docs);
    for (const entry of docs) {
      rawDocs.push(entry?.doc ?? entry);
    }
  }
  return mapRecommendedDocs(rawDocs, "최근 도서관 대출 급상승 도서");
}

/**
 * 정보나루 스로틀링을 피하기 위해 3초 간격으로 천천히
 * 전체 인기 + 급상승 + KDC 0~9 장르를 하루 1회 백그라운드 동기화합니다.
 */
export async function scheduleDiscoverWarmup() {
  if (process.env.NODE_ENV === "test") return;
  const authKey = process.env.DATA4LIBRARY_API_KEY?.trim();
  if (!authKey) return;

  const targetDate = getYesterdayKstDateString();
  if (lastWarmedDate === targetDate || warmupInProgressDate === targetDate) {
    return;
  }

  warmupInProgressDate = targetDate;

  const tasks = [
    {
      cacheKey: "popular:all",
      fetcher: () => fetchPopularAllFromApi(authKey, targetDate),
    },
    {
      cacheKey: "hot_trend",
      fetcher: () => fetchHotTrendFromApi(authKey, targetDate),
    },
    ...KDC_CODES.map((kdc) => ({
      cacheKey: `popular:kdc:${kdc}`,
      fetcher: () => fetchPopularByKdcFromApi(authKey, kdc, targetDate),
    })),
  ];

  try {
    for (const task of tasks) {
      const dbEntry = await readDiscoverDbCache(task.cacheKey);
      if (
        dbEntry &&
        dbEntry.dataDate === targetDate &&
        dbEntry.items.length > 0
      ) {
        setCached(listCache, task.cacheKey, dbEntry.items, LIST_CACHE_TTL_MS);
        continue;
      }

      try {
        const items = await task.fetcher();
        if (Array.isArray(items) && items.length > 0) {
          setCached(listCache, task.cacheKey, items, LIST_CACHE_TTL_MS);
          await writeDiscoverDbCache(task.cacheKey, targetDate, items);
        }
      } catch (err) {
        console.warn(
          `[discoverRoute] warmup skipped for ${task.cacheKey}:`,
          err?.message || err,
        );
      }

      await sleep(WARMUP_INTERVAL_MS);
    }
    lastWarmedDate = targetDate;
  } finally {
    if (warmupInProgressDate === targetDate) {
      warmupInProgressDate = null;
    }
  }
}

discoverRoute.get("/books/popular", async (req, res) => {
  const kdc = normalizeKdcFilter(req.query.kdc);
  const pageSize = parsePageSize(req.query.pageSize);

  const authKey = process.env.DATA4LIBRARY_API_KEY?.trim();
  if (!authKey) {
    return res.json(buildDemoPopularResponse(kdc, pageSize));
  }

  // 하루 1회 백그라운드 전 장르 동기화 트리거 (이미 완료되었으면 즉시 리턴)
  void scheduleDiscoverWarmup();

  try {
    if (kdc) {
      let kdcItems = null;
      try {
        kdcItems = await resolveWithTwoTierCache({
          cacheKey: `popular:kdc:${kdc}`,
          endpoint: "loanItemSrch",
          fetcher: (targetDate) =>
            fetchPopularByKdcFromApi(authKey, kdc, targetDate),
        });
      } catch (kdcErr) {
        console.warn(
          `[discoverRoute] popular kdc=${kdc} failed, falling back to pool:`,
          kdcErr?.message || kdcErr,
        );
      }

      if (Array.isArray(kdcItems) && kdcItems.length > 0) {
        const items = kdcItems.slice(0, pageSize).map((item, index) => ({
          ...item,
          rank: index + 1,
        }));
        return res.json({
          mode: "live",
          kdc,
          items,
        });
      }
    }

    const pool = await resolveWithTwoTierCache({
      cacheKey: "popular:all",
      endpoint: "loanItemSrch",
      fetcher: (targetDate) => fetchPopularAllFromApi(authKey, targetDate),
    });

    if (!Array.isArray(pool) || pool.length === 0) {
      return res.json(buildDemoPopularResponse(kdc, pageSize));
    }

    const filtered = kdc ? pool.filter((item) => item.kdcCode === kdc) : pool;
    const items = filtered.slice(0, pageSize).map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    return res.json({
      mode: "live",
      kdc: kdc || null,
      items,
    });
  } catch (err) {
    console.warn(
      "[discoverRoute] popular fallback to demo:",
      err?.message || err,
    );
    return res.json(buildDemoPopularResponse(kdc, pageSize));
  }
});

discoverRoute.get("/books/recommended", async (req, res) => {
  const kdc = normalizeKdcFilter(req.query.kdc);
  const isbn = extractIsbn13(
    typeof req.query.isbn === "string" ? req.query.isbn : "",
  );

  const authKey = process.env.DATA4LIBRARY_API_KEY?.trim();
  if (!authKey) {
    return res.json(buildDemoRecommendedResponse(kdc));
  }

  void scheduleDiscoverWarmup();

  try {
    let mapped = null;

    if (isbn) {
      const isbnCacheKey = `recommended_isbn:${isbn}`;
      mapped = getCached(listCache, isbnCacheKey);
      if (mapped) {
        recordExternalApiCall({
          provider: "data4library",
          endpoint: "recommandList",
          cached: true,
        });
      } else {
        const result = await fetchData4LibraryJson("recommandList", {
          authKey,
          isbn13: isbn,
        });
        if (result.ok) {
          const rawDocs = toArray(result.data?.response?.docs).map(
            (entry) => entry?.book ?? entry?.doc ?? entry,
          );
          mapped = mapRecommendedDocs(
            rawDocs,
            "선택한 도서와 함께 많이 읽힌 추천 도서",
          );
          setCached(listCache, isbnCacheKey, mapped, LIST_CACHE_TTL_MS);
        }
      }
    }

    if (!mapped || mapped.length === 0) {
      mapped = await resolveWithTwoTierCache({
        cacheKey: "hot_trend",
        endpoint: "hotTrend",
        fetcher: (targetDate) => fetchHotTrendFromApi(authKey, targetDate),
      });
    }

    if (!Array.isArray(mapped) || mapped.length === 0) {
      return res.json(buildDemoRecommendedResponse(kdc));
    }

    let filtered = kdc ? mapped.filter((item) => item.kdcCode === kdc) : mapped;

    // 특정 KDC 장르가 급상승 풀에 비어 있으면 해당 장르 일일 캐시 인기 도서로 보강
    if (kdc && filtered.length === 0) {
      try {
        const kdcItems = await resolveWithTwoTierCache({
          cacheKey: `popular:kdc:${kdc}`,
          endpoint: "loanItemSrch",
          fetcher: (targetDate) =>
            fetchPopularByKdcFromApi(authKey, kdc, targetDate),
        });
        if (Array.isArray(kdcItems) && kdcItems.length > 0) {
          filtered = kdcItems.map((item) => ({
            ...item,
            reason: `${KDC_GENRE_MAP[kdc] ?? "장르"} 분야 인기 추천 도서`,
          }));
        }
      } catch {
        // 보강 실패 시 빈 목록 대신 데모 폴백으로 넘어가지 않도록 유지
      }
    }

    const items = filtered.map((item, index) => ({
      rank: index + 1,
      ...item,
    }));

    return res.json({
      mode: "live",
      kdc: kdc || null,
      items,
    });
  } catch (err) {
    console.warn(
      "[discoverRoute] recommended fallback to demo:",
      err?.message || err,
    );
    return res.json(buildDemoRecommendedResponse(kdc));
  }
});

discoverRoute.get("/books/genres", async (req, res) => {
  const rawIsbns = typeof req.query.isbns === "string" ? req.query.isbns : "";
  const isbns = Array.from(
    new Set(
      rawIsbns
        .split(",")
        .map((token) => extractIsbn13(token))
        .filter(Boolean),
    ),
  ).slice(0, MAX_GENRE_ISBNS);

  const authKey = process.env.DATA4LIBRARY_API_KEY?.trim();

  if (isbns.length === 0) {
    return res.json({
      mode: authKey ? "live" : "demo",
      ...(authKey ? {} : { notice: DEMO_NOTICE }),
      genres: {},
    });
  }

  if (!authKey) {
    const genres = Object.fromEntries(isbns.map((isbn) => [isbn, null]));
    return res.json({
      mode: "demo",
      notice: DEMO_NOTICE,
      genres,
    });
  }

  /** @type {Record<string, { kdcCode: string, genre: string } | null>} */
  const genres = {};
  const missingIsbns = [];

  for (const isbn of isbns) {
    const cached = getCached(genreCache, isbn);
    if (cached !== undefined) {
      genres[isbn] = cached;
    } else {
      missingIsbns.push(isbn);
    }
  }

  let fallbackToDemo = false;

  for (const isbn of missingIsbns) {
    if (fallbackToDemo) {
      genres[isbn] = null;
      continue;
    }

    try {
      const result = await fetchData4LibraryJson("srchDtlList", {
        authKey,
        isbn13: isbn,
        loaninfoYN: "N",
      });

      if (!result.ok) {
        // 승인 대기 등 API 에러 시 나머지 ISBN 호출을 중단하고 demo 모드로 응답
        fallbackToDemo = true;
        genres[isbn] = null;
        continue;
      }

      const detailEntries = toArray(result.data?.response?.detail);
      const firstDetail = detailEntries[0]?.book ?? detailEntries[0];
      const resolved = resolveKdcFromClassNo(firstDetail?.class_no);
      const description =
        typeof firstDetail?.description === "string"
          ? firstDetail.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
          : "";
      genres[isbn] = resolved;
      setCached(genreCache, isbn, resolved, GENRE_CACHE_TTL_MS);

      if (resolved || description) {
        void persistBookMetadataByIsbn(isbn, {
          kdcCode: resolved?.kdcCode ?? "",
          genre: resolved?.genre ?? "",
          description,
        });
      }
    } catch (err) {
      console.warn(
        `[discoverRoute] srchDtlList failed for ${isbn}:`,
        err?.message || err,
      );
      fallbackToDemo = true;
      genres[isbn] = null;
    }
  }

  if (fallbackToDemo) {
    return res.json({
      mode: "demo",
      notice: DEMO_NOTICE,
      genres,
    });
  }

  return res.json({
    mode: "live",
    genres,
  });
});

function isMissingColumnError(error) {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204";
}

async function persistBookMetadataByIsbn(
  isbn,
  { kdcCode, genre, description },
) {
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data: rows, error: selectError } = await supabaseAdmin
      .from("books")
      .select("id, description")
      .ilike("isbn", `%${isbn}%`)
      .limit(20);

    if (selectError) {
      console.warn(
        `[discoverRoute] books metadata lookup skipped for ${isbn}:`,
        selectError.code,
        selectError.message,
      );
      return;
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return;
    }

    for (const row of rows) {
      const updatePayload = {};
      if (kdcCode) updatePayload.kdc_code = kdcCode;
      if (genre) updatePayload.genre = genre;
      if (
        description &&
        (!row.description || !String(row.description).trim())
      ) {
        updatePayload.description = description;
      }

      if (Object.keys(updatePayload).length === 0) continue;

      const { error: updateError } = await supabaseAdmin
        .from("books")
        .update(updatePayload)
        .eq("id", row.id);

      if (updateError) {
        console.warn(
          `[discoverRoute] books metadata persist failed for book ${row.id} (isbn ${isbn}):`,
          updateError.code,
          updateError.message,
        );
        if (isMissingColumnError(updateError)) {
          return;
        }
      }
    }
  } catch (err) {
    console.warn(
      `[discoverRoute] books metadata background persist error for ${isbn}:`,
      err?.message || err,
    );
  }
}

discoverRoute.post("/books/enrich", requireAuth, async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({
      code: "invalid_payload",
      error: "Request body must be a JSON object",
    });
  }

  const userBookId =
    typeof body.userBookId === "string" ? body.userBookId.trim() : "";
  const isbn = typeof body.isbn === "string" ? extractIsbn13(body.isbn) : "";
  const altIsbns = Array.isArray(body.altIsbns)
    ? body.altIsbns.filter((v) => typeof v === "string" && v.trim()).slice(0, 5)
    : [];

  if (!userBookId && !isbn) {
    return res.status(400).json({
      code: "invalid_payload",
      error: "userBookId or isbn is required",
    });
  }

  const description =
    typeof body.description === "string"
      ? body.description.trim().slice(0, MAX_DESCRIPTION_LENGTH)
      : "";
  const kdcCode =
    typeof body.kdcCode === "string" ? body.kdcCode.trim().slice(0, 10) : "";
  const genre =
    typeof body.genre === "string" ? body.genre.trim().slice(0, 50) : "";

  const updatePayload = {};
  if (description) updatePayload.description = description;
  if (kdcCode) updatePayload.kdc_code = kdcCode;
  if (genre) updatePayload.genre = genre;

  try {
    const supabaseAdmin = getSupabaseAdmin();
    let bookId = null;
    let bookRow = null;

    if (userBookId) {
      const { data: userBook, error: lookupError } = await supabaseAdmin
        .from("user_books")
        .select("book_id, book:books(id, isbn, page_count)")
        .eq("id", userBookId)
        .eq("user_id", req.user.id)
        .single();

      if (lookupError) {
        if (lookupError.code === "PGRST116") {
          return res.status(404).json({
            code: "not_found",
            error: "User book not found",
          });
        }
        console.error(
          "[discoverRoute] POST /books/enrich lookup error:",
          lookupError,
        );
        return res.status(500).json({
          code: "database_error",
          error: "Database operation failed",
        });
      }

      bookId = userBook?.book_id ?? null;
      bookRow = Array.isArray(userBook?.book)
        ? (userBook.book[0] ?? null)
        : (userBook?.book ?? null);
    } else if (isbn) {
      const { data: userBooks, error: lookupError } = await supabaseAdmin
        .from("user_books")
        .select("book_id, book:books!inner(id, isbn, page_count)")
        .eq("user_id", req.user.id)
        .ilike("book.isbn", `%${isbn}%`)
        .limit(1);

      if (lookupError) {
        console.error(
          "[discoverRoute] POST /books/enrich isbn lookup error:",
          lookupError,
        );
        return res.status(500).json({
          code: "database_error",
          error: "Database operation failed",
        });
      }

      const matched = userBooks?.[0] ?? null;
      bookId = matched?.book_id ?? null;
      bookRow = Array.isArray(matched?.book)
        ? (matched.book[0] ?? null)
        : (matched?.book ?? null);
      if (!bookId) {
        return res.status(404).json({
          code: "not_found",
          error: "User book not found",
        });
      }
    }

    if (!bookId) {
      return res.status(404).json({
        code: "not_found",
        error: "Book not found",
      });
    }

    const existingPageCount =
      typeof bookRow?.page_count === "number" ? bookRow.page_count : null;
    let pageCountSource = null;

    if (existingPageCount === null || existingPageCount <= 0) {
      const targetIsbn =
        isbn || (typeof bookRow?.isbn === "string" ? bookRow.isbn : "");
      if (targetIsbn || altIsbns.length > 0) {
        const lookupResult = await lookupPageCountByIsbn(targetIsbn, {
          altIsbns,
        });
        if (lookupResult?.pageCount) {
          updatePayload.page_count = lookupResult.pageCount;
          pageCountSource = lookupResult.source;
        }
      }
    }

    if (Object.keys(updatePayload).length === 0) {
      return res.status(200).json({
        ok: true,
        updated: false,
        bookId,
        pageCount: existingPageCount,
      });
    }

    const hasOnlyPageCount =
      Object.keys(updatePayload).length === 1 &&
      Object.prototype.hasOwnProperty.call(updatePayload, "page_count");

    let updateQuery = supabaseAdmin
      .from("books")
      .update(updatePayload)
      .eq("id", bookId);

    if (hasOnlyPageCount) {
      updateQuery = updateQuery.is("page_count", null);
    }

    const { error: updateError } = await updateQuery;

    if (updateError) {
      if (isMissingColumnError(updateError)) {
        if (updatePayload.page_count !== undefined) {
          const { error: pageOnlyError } = await supabaseAdmin
            .from("books")
            .update({ page_count: updatePayload.page_count })
            .eq("id", bookId)
            .is("page_count", null);

          if (!pageOnlyError) {
            return res.status(200).json({
              ok: true,
              updated: true,
              bookId,
              pageCount: updatePayload.page_count,
              ...(pageCountSource ? { pageCountSource } : {}),
            });
          }
        }
        console.warn(
          "[discoverRoute] POST /books/enrich skipped (columns not ready):",
          updateError.code,
          updateError.message,
        );
        return res.status(200).json({
          ok: false,
          skipped: "columns_not_ready",
        });
      }
      console.error(
        "[discoverRoute] POST /books/enrich update error:",
        updateError,
      );
      return res.status(500).json({
        code: "database_error",
        error: "Failed to enrich book metadata",
      });
    }

    return res.status(200).json({
      ok: true,
      updated: true,
      bookId,
      pageCount: updatePayload.page_count ?? existingPageCount,
      ...(pageCountSource ? { pageCountSource } : {}),
    });
  } catch (err) {
    console.error("[discoverRoute] POST /books/enrich unexpected error:", err);
    return res.status(500).json({
      code: "database_error",
      error: "Database operation failed",
    });
  }
});

function decodeBasicHtmlEntities(raw) {
  const fromCodePoint = (code, fallback) => {
    if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return fallback;
    try {
      return String.fromCodePoint(code);
    } catch {
      return fallback;
    }
  };
  return String(raw || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div)>/gi, " ")
    .replace(
      /<\/?(?:br|p|div|span|b|strong|i|em|u|s|sub|sup|ul|ol|li|h[1-6]|a|hr|font|blockquote|pre|code|img|table|tr|td|th|thead|tbody|section|article)\b[^>]*>/gi,
      "",
    )
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (m, c) => fromCodePoint(Number(c), m))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, c) => fromCodePoint(parseInt(c, 16), m))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<\/?(?:br|p|div|span|b|strong|i|em|u|s|sub|sup|ul|ol|li|h[1-6]|a|hr|font|blockquote|pre|code|img|table|tr|td|th|thead|tbody|section|article)\b[^>]*>/gi,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
}

discoverRoute.get("/books/description", async (req, res) => {
  const isbn13 = extractIsbn13(
    typeof req.query.isbn === "string" ? req.query.isbn : "",
  );
  if (!isbn13) {
    return res.status(400).json({
      code: "invalid_isbn",
      error: "유효한 13자리 ISBN이 필요합니다.",
    });
  }

  const cached = getCached(descriptionCache, isbn13);
  if (cached !== undefined) {
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "srchDtlList",
      cached: true,
    });
    return res.json({ isbn13, description: cached || null });
  }

  const authKey = process.env.DATA4LIBRARY_API_KEY?.trim();
  if (!authKey) {
    return res.json({ isbn13, description: null });
  }

  try {
    const result = await fetchData4LibraryJson("srchDtlList", {
      authKey,
      isbn13,
    });

    if (!result.ok) {
      return res.json({ isbn13, description: null });
    }

    const detailList = toArray(result.data?.response?.detail);
    const firstBook = detailList[0]?.book ?? detailList[0] ?? null;
    const rawDescription =
      typeof firstBook?.description === "string" ? firstBook.description : "";
    const cleaned = decodeBasicHtmlEntities(rawDescription).slice(
      0,
      MAX_DESCRIPTION_LENGTH,
    );

    setCached(descriptionCache, isbn13, cleaned, GENRE_CACHE_TTL_MS);
    return res.json({ isbn13, description: cleaned || null });
  } catch {
    return res.json({ isbn13, description: null });
  }
});
