import express from "express";
import { recordExternalApiCall } from "./apiMetricsStore.js";

export const nearbyLibraryRoute = express.Router();

const EXTERNAL_TIMEOUT_MS = 6_000;
const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3시간 (대출 가능 여부는 전일 기준)
const CALL_INFO_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24시간 (청구기호·자료위치는 거의 불변)
const MAX_CACHE_ENTRIES = 500;
const DEFAULT_LIMIT = 3;
const MAX_LIMIT = 10;
const MIN_RADIUS_KM = 1;
const MAX_RADIUS_KM = 50;

// 도서관 정보나루 시·도 코드 (region)
const SIDO_TO_REGION_CODE = new Map([
  ["서울특별시", "11"],
  ["서울", "11"],
  ["부산광역시", "21"],
  ["부산", "21"],
  ["대구광역시", "22"],
  ["대구", "22"],
  ["인천광역시", "23"],
  ["인천", "23"],
  ["광주광역시", "24"],
  ["광주", "24"],
  ["대전광역시", "25"],
  ["대전", "25"],
  ["울산광역시", "26"],
  ["울산", "26"],
  ["세종특별자치시", "29"],
  ["세종", "29"],
  ["경기도", "31"],
  ["경기", "31"],
  ["강원특별자치도", "32"],
  ["강원도", "32"],
  ["강원", "32"],
  ["충청북도", "33"],
  ["충북", "33"],
  ["충청남도", "34"],
  ["충남", "34"],
  ["전북특별자치도", "35"],
  ["전라북도", "35"],
  ["전북", "35"],
  ["전라남도", "36"],
  ["전남", "36"],
  ["경상북도", "37"],
  ["경북", "37"],
  ["경상남도", "38"],
  ["경남", "38"],
  ["제주특별자치도", "39"],
  ["제주", "39"],
]);

/** @type {Map<string, { expiresAt: number, value: unknown }>} */
const responseCache = new Map();

export function getNearbyCacheStats() {
  return {
    size: responseCache.size,
    maxSize: MAX_CACHE_ENTRIES,
  };
}

export function clearNearbyCache() {
  const cleared = responseCache.size;
  responseCache.clear();
  return cleared;
}

function getCached(key) {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(key, value, ttlMs = CACHE_TTL_MS) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    expiresAt: Date.now() + ttlMs,
    value,
  });
}

function normalizeOptionalString(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  if (trimmed.length === 0 || trimmed === "-") return null;
  return trimmed;
}

function parseOptionalRadiusKm(raw) {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return Math.min(Math.max(parsed, MIN_RADIUS_KM), MAX_RADIUS_KM);
}

function isValidIsbn10(isbn10) {
  if (!/^\d{9}[\dX]$/.test(isbn10)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const ch = isbn10[i];
    const value = ch === "X" ? 10 : Number(ch);
    sum += value * (10 - i);
  }
  return sum % 11 === 0;
}

function convertIsbn10To13(rawIsbn10) {
  const cleaned = String(rawIsbn10 || "")
    .replace(/[^0-9Xx]/g, "")
    .toUpperCase();
  if (!isValidIsbn10(cleaned)) return "";

  const prefix12 = `978${cleaned.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(prefix12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${prefix12}${checkDigit}`;
}

function extractIsbn13(raw) {
  if (typeof raw !== "string") return "";
  const tokens = raw
    .split(/[\s,;]+/)
    .map((token) => token.replace(/[^0-9Xx]/g, "").toUpperCase())
    .filter(Boolean);
  const isbn13 = tokens.find((token) => /^\d{13}$/.test(token));
  if (isbn13) return isbn13;

  for (const token of tokens) {
    const converted = convertIsbn10To13(token);
    if (converted) return converted;
  }

  return "";
}

function calculateDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6_371_000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const SIDO_CENTROIDS = [
  { regionCode: "11", sido: "서울특별시", lat: 37.5665, lng: 126.978 },
  { regionCode: "21", sido: "부산광역시", lat: 35.1796, lng: 129.0756 },
  { regionCode: "22", sido: "대구광역시", lat: 35.8714, lng: 128.6014 },
  { regionCode: "23", sido: "인천광역시", lat: 37.4563, lng: 126.7052 },
  { regionCode: "24", sido: "광주광역시", lat: 35.1595, lng: 126.8526 },
  { regionCode: "25", sido: "대전광역시", lat: 36.3504, lng: 127.3845 },
  { regionCode: "26", sido: "울산광역시", lat: 35.5384, lng: 129.3114 },
  { regionCode: "29", sido: "세종특별자치시", lat: 36.4801, lng: 127.289 },
  { regionCode: "31", sido: "경기도", lat: 37.2752, lng: 127.0095 },
  { regionCode: "32", sido: "강원특별자치도", lat: 37.8854, lng: 127.7298 },
  { regionCode: "33", sido: "충청북도", lat: 36.6357, lng: 127.4917 },
  { regionCode: "34", sido: "충청남도", lat: 36.6588, lng: 126.6728 },
  { regionCode: "35", sido: "전북특별자치도", lat: 35.8203, lng: 127.1088 },
  { regionCode: "36", sido: "전라남도", lat: 34.8161, lng: 126.4629 },
  { regionCode: "37", sido: "경상북도", lat: 36.576, lng: 128.5056 },
  { regionCode: "38", sido: "경상남도", lat: 35.2383, lng: 128.6924 },
  { regionCode: "39", sido: "제주특별자치도", lat: 33.4996, lng: 126.5312 },
];

function resolveRegionFallbackByCoords(lat, lng) {
  // 대한민국 대략적 영역(위도 33~39, 경도 124~132) 밖이면 null
  if (lat < 33 || lat > 39 || lng < 124 || lng > 132) return null;

  let nearest = SIDO_CENTROIDS[0];
  let minDistance = Infinity;
  for (const item of SIDO_CENTROIDS) {
    const dist = calculateDistanceMeters(lat, lng, item.lat, item.lng);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = item;
    }
  }
  return {
    sido: nearest.sido,
    gungu: "",
    regionCode: nearest.regionCode,
  };
}

async function resolveRegionByKakao(lat, lng) {
  const kakaoApiKey = process.env.KAKAO_REST_API_KEY;
  if (!kakaoApiKey) return resolveRegionFallbackByCoords(lat, lng);

  const roundedKey = `region:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = getCached(roundedKey);
  if (cached) return cached;

  const url = `https://dapi.kakao.com/v2/local/geo/coord2regioncode.json?x=${encodeURIComponent(
    String(lng),
  )}&y=${encodeURIComponent(String(lat))}`;

  try {
    const startedAt = Date.now();
    const response = await fetch(url, {
      headers: { Authorization: `KakaoAK ${kakaoApiKey}` },
      signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    });
    recordExternalApiCall({
      provider: "kakao",
      endpoint: "coord2region",
      ok: response.ok,
      status: response.status,
      latencyMs: Date.now() - startedAt,
    });
    if (!response.ok) {
      return resolveRegionFallbackByCoords(lat, lng);
    }

    const data = await response.json();
    const doc =
      data?.documents?.find((d) => d.region_type === "H") ??
      data?.documents?.[0];
    if (!doc) return resolveRegionFallbackByCoords(lat, lng);

    const sido = doc.region_1depth_name || "";
    const gungu = doc.region_2depth_name || "";
    const regionCode = SIDO_TO_REGION_CODE.get(sido) ?? null;
    if (!regionCode) return resolveRegionFallbackByCoords(lat, lng);

    const result = { sido, gungu, regionCode };
    setCached(roundedKey, result);
    return result;
  } catch {
    return resolveRegionFallbackByCoords(lat, lng);
  }
}

async function fetchLibrariesHoldingBook(authKey, isbn13, regionCode) {
  const libCacheKey = `libSrch:${isbn13}:${regionCode}`;
  const cachedLibs = getCached(libCacheKey);
  if (cachedLibs) return cachedLibs;

  const url = new URL("http://data4library.kr/api/libSrchByBook");
  url.searchParams.set("authKey", authKey);
  url.searchParams.set("isbn", isbn13);
  url.searchParams.set("region", regionCode);
  url.searchParams.set("pageSize", "500");
  url.searchParams.set("format", "json");

  const startedAt = Date.now();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
  });
  const latencyMs = Date.now() - startedAt;
  if (!response.ok) {
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "libSrchByBook",
      ok: false,
      status: response.status,
      latencyMs,
    });
    throw Object.assign(new Error(`libSrchByBook_${response.status}`), {
      status: 502,
    });
  }

  const data = await response.json();
  recordExternalApiCall({
    provider: "data4library",
    endpoint: "libSrchByBook",
    ok: !data?.response?.error,
    status: response.status,
    latencyMs,
  });
  if (data?.response?.error) {
    throw Object.assign(new Error(String(data.response.error)), {
      status: 502,
      code: data.response.errCode || "data4library_error",
    });
  }
  const rawLibs = data?.response?.libs;
  const libs = Array.isArray(rawLibs) ? rawLibs : rawLibs ? [rawLibs] : [];
  const filtered = libs
    .map((entry) => entry?.lib ?? entry)
    .filter((lib) => lib && lib.libCode && lib.latitude && lib.longitude);

  setCached(libCacheKey, filtered);
  return filtered;
}

function extractFirstCallInfo(rawCallNumbers) {
  if (!rawCallNumbers) return null;

  const candidates = [];
  if (Array.isArray(rawCallNumbers)) {
    for (const entry of rawCallNumbers) {
      if (!entry || typeof entry !== "object") continue;
      if (Array.isArray(entry.callNumber)) {
        candidates.push(...entry.callNumber);
      } else if (entry.callNumber && typeof entry.callNumber === "object") {
        candidates.push(entry.callNumber);
      } else {
        candidates.push(entry);
      }
    }
  } else if (typeof rawCallNumbers === "object") {
    if (Array.isArray(rawCallNumbers.callNumber)) {
      candidates.push(...rawCallNumbers.callNumber);
    } else if (
      rawCallNumbers.callNumber &&
      typeof rawCallNumbers.callNumber === "object"
    ) {
      candidates.push(rawCallNumbers.callNumber);
    } else {
      candidates.push(rawCallNumbers);
    }
  }

  const validCandidates = candidates.filter(
    (item) => item && typeof item === "object",
  );
  if (validCandidates.length === 0) return null;

  return (
    validCandidates.find(
      (item) =>
        normalizeOptionalString(item.callNumber) ||
        normalizeOptionalString(item.book_code) ||
        normalizeOptionalString(item.separate_shelf_code) ||
        normalizeOptionalString(item.shelf_loc_name) ||
        normalizeOptionalString(item.separate_shelf_name),
    ) ?? validCandidates[0]
  );
}

async function fetchBookExist(authKey, libCode, isbn13) {
  const url = new URL("http://data4library.kr/api/bookExist");
  url.searchParams.set("authKey", authKey);
  url.searchParams.set("libCode", String(libCode));
  url.searchParams.set("isbn13", isbn13);
  url.searchParams.set("format", "json");

  const startedAt = Date.now();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
  });
  recordExternalApiCall({
    provider: "data4library",
    endpoint: "bookExist",
    ok: response.ok,
    status: response.status,
    latencyMs: Date.now() - startedAt,
  });
  if (!response.ok) return null;

  const data = await response.json();
  const result = data?.response?.result;
  if (!result) return null;

  return {
    hasBook: result.hasBook === "Y",
    loanAvailable: result.loanAvailable === "Y",
  };
}

async function fetchHoldingCallInfo(authKey, libCode, isbn13) {
  const cacheKey = `itemSrch:${libCode}:${isbn13}`;
  const cached = getCached(cacheKey);
  if (cached !== null) return cached;

  const url = new URL("http://data4library.kr/api/itemSrch");
  url.searchParams.set("authKey", authKey);
  url.searchParams.set("libCode", String(libCode));
  url.searchParams.set("type", "ALL");
  url.searchParams.set("isbn13", isbn13);
  url.searchParams.set("pageSize", "5");
  url.searchParams.set("format", "json");

  const startedAt = Date.now();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
  });
  recordExternalApiCall({
    provider: "data4library",
    endpoint: "bookExist",
    ok: response.ok,
    status: response.status,
    latencyMs: Date.now() - startedAt,
  });
  if (!response.ok) return null;

  const data = await response.json();
  if (data?.response?.error) return null;

  const rawDocs = data?.response?.docs;
  const firstEntry = Array.isArray(rawDocs) ? rawDocs[0] : rawDocs;
  const firstDoc = firstEntry?.doc ?? firstEntry;
  if (!firstDoc || typeof firstDoc !== "object") return null;

  const firstCall = extractFirstCallInfo(firstDoc.callNumbers);

  const callNumber =
    normalizeOptionalString(firstCall?.callNumber) ||
    normalizeOptionalString(
      [
        firstCall?.separate_shelf_code,
        firstDoc.class_no,
        firstCall?.book_code,
        firstCall?.copy_code,
      ]
        .map((part) => normalizeOptionalString(part))
        .filter(Boolean)
        .join(" "),
    );

  const shelfLocation =
    normalizeOptionalString(firstCall?.shelf_loc_name) ||
    normalizeOptionalString(firstCall?.separate_shelf_name) ||
    null;

  const result = { callNumber, shelfLocation };
  setCached(cacheKey, result, CALL_INFO_CACHE_TTL_MS);
  return result;
}

function buildDemoLibraries(isbn13, lat, lng, limit, radiusKm = null) {
  // ISBN 해시 기반으로 결정론적이면서도 사실적인 테스트 데이터 생성
  const seed = Number(isbn13.slice(-4)) || 1024;
  const samples = [
    {
      libCode: "DEMO-01",
      libName: "중앙공공도서관",
      address: "현재 위치 인근 공공도서관",
      dLat: 0.0038,
      dLng: 0.0029,
      tel: "02-731-1100",
      operatingTime: "평일 09:00~20:00 / 주말 09:00~17:00",
      closed: "매주 월요일, 법정공휴일",
      loanAvailable: seed % 3 !== 0,
      shelfLocation: "2층 종합자료실",
      callNumber: `813.${(seed % 9) + 1} ㄱ${(seed % 89) + 10}ㅂ`,
      homepage: "https://www.data4library.kr",
    },
    {
      libCode: "DEMO-02",
      libName: "구립정보도서관",
      address: "현재 위치 인근 구립도서관",
      dLat: -0.0072,
      dLng: 0.0061,
      tel: "02-345-2210",
      operatingTime: "화~금 09:00~21:00 / 토·일 09:00~18:00",
      closed: "매월 둘째·넷째 월요일",
      loanAvailable: true,
      shelfLocation: "3층 인문·문학자료실",
      callNumber: `813.${(seed % 9) + 1} ㄴ${(seed % 79) + 20}ㅅ c.2`,
      homepage: "https://www.data4library.kr",
    },
    {
      libCode: "DEMO-03",
      libName: "시립열린도서관",
      address: "현재 위치 인근 시립도서관",
      dLat: 0.0145,
      dLng: -0.0112,
      tel: "02-2133-0300",
      operatingTime: "화~금 09:00~21:00 / 주말 09:00~18:00",
      closed: "매주 월요일 및 일요일을 제외한 공휴일",
      loanAvailable: seed % 2 === 0,
      shelfLocation: "1층 신착·일반자료실",
      callNumber: `818.${(seed % 9) + 1} ㄷ${(seed % 69) + 30}ㅈ`,
      homepage: "https://www.data4library.kr",
    },
    {
      libCode: "DEMO-04",
      libName: "푸른숲도서관",
      address: "현재 위치 인근 지역도서관",
      dLat: 0.026,
      dLng: 0.021,
      tel: "02-456-7890",
      operatingTime: "평일 09:00~20:00 / 주말 09:00~18:00",
      closed: "매주 화요일, 법정공휴일",
      loanAvailable: seed % 4 !== 0,
      shelfLocation: "2층 일반자료실",
      callNumber: `813.${(seed % 9) + 1} ㄹ${(seed % 59) + 40}ㅁ`,
      homepage: "https://www.data4library.kr",
    },
    {
      libCode: "DEMO-05",
      libName: "한빛문화도서관",
      address: "현재 위치 인근 문화도서관",
      dLat: -0.052,
      dLng: -0.041,
      tel: "02-890-1234",
      operatingTime: "매일 09:00~18:00",
      closed: "매월 첫째·셋째 월요일",
      loanAvailable: true,
      shelfLocation: "4층 종합자료실",
      callNumber: `818.${(seed % 9) + 1} ㅁ${(seed % 49) + 50}ㅇ`,
      homepage: "https://www.data4library.kr",
    },
  ];

  const maxDistanceMeters = radiusKm !== null ? radiusKm * 1000 : null;

  return samples
    .map((item) => {
      const targetLat = Number((lat + item.dLat).toFixed(6));
      const targetLng = Number((lng + item.dLng).toFixed(6));
      return {
        libCode: item.libCode,
        libName: item.libName,
        address: item.address,
        latitude: Number.isFinite(targetLat) ? targetLat : null,
        longitude: Number.isFinite(targetLng) ? targetLng : null,
        tel: item.tel,
        operatingTime: item.operatingTime,
        closed: item.closed,
        distanceMeters: calculateDistanceMeters(lat, lng, targetLat, targetLng),
        hasBook: true,
        loanAvailable: item.loanAvailable,
        shelfLocation: item.shelfLocation,
        callNumber: item.callNumber,
        homepage: item.homepage,
      };
    })
    .filter((lib) =>
      maxDistanceMeters === null
        ? true
        : lib.distanceMeters <= maxDistanceMeters,
    )
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

nearbyLibraryRoute.get("/libraries/nearby", async (req, res) => {
  const isbn13 = extractIsbn13(req.query.isbn);
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const rawLimit = Number(req.query.limit ?? DEFAULT_LIMIT);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(Math.trunc(rawLimit), 1), MAX_LIMIT)
    : DEFAULT_LIMIT;
  const rawOffset = Number(req.query.offset ?? 0);
  const offset =
    Number.isFinite(rawOffset) && rawOffset > 0
      ? Math.min(Math.trunc(rawOffset), 500)
      : 0;
  const radiusKm = parseOptionalRadiusKm(req.query.radiusKm);
  const keyword =
    typeof req.query.keyword === "string"
      ? req.query.keyword.trim().toLowerCase().slice(0, 40)
      : "";

  if (!isbn13) {
    return res.status(400).json({
      code: "invalid_isbn",
      error: "유효한 13자리 ISBN이 필요합니다.",
    });
  }

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return res.status(400).json({
      code: "invalid_coordinates",
      error: "유효한 위도/경도 좌표가 필요합니다.",
    });
  }

  const data4LibKey = process.env.DATA4LIBRARY_API_KEY?.trim();

  // API 키 미설정 시 테스트용 데모 데이터로 폴백
  if (!data4LibKey) {
    let regionLabel = "현재 위치 기준";
    try {
      const region = await resolveRegionByKakao(lat, lng);
      if (region?.sido) {
        regionLabel = [region.sido, region.gungu].filter(Boolean).join(" ");
      }
    } catch {
      // 역지오코딩 실패 시 기본 라벨 유지
    }

    const allDemo = buildDemoLibraries(isbn13, lat, lng, MAX_LIMIT, null);
    const totalWithin5km = allDemo.filter(
      (lib) => lib.distanceMeters <= 5_000,
    ).length;
    const filteredDemo = buildDemoLibraries(
      isbn13,
      lat,
      lng,
      MAX_LIMIT,
      radiusKm,
    ).filter((lib) =>
      keyword
        ? lib.libName.toLowerCase().includes(keyword) ||
          lib.address.toLowerCase().includes(keyword)
        : true,
    );
    const pagedDemo = filteredDemo.slice(offset, offset + limit);

    return res.json({
      mode: "demo",
      isbn13,
      regionLabel,
      asOf: "테스트 데모 데이터 (DATA4LIBRARY_API_KEY 미설정)",
      totalWithin5km,
      totalCount: filteredDemo.length,
      hasMore: offset + pagedDemo.length < filteredDemo.length,
      libraries: pagedDemo,
    });
  }

  const rawAltIsbns =
    typeof req.query.altIsbns === "string" ? req.query.altIsbns : "";
  const altIsbns = Array.from(
    new Set(
      rawAltIsbns
        .split(",")
        .map((token) => extractIsbn13(token))
        .filter((token) => Boolean(token) && token !== isbn13),
    ),
  ).slice(0, 4);
  const candidateIsbns = [isbn13, ...altIsbns];
  const altKey = altIsbns.length > 0 ? altIsbns.join(",") : "none";

  const cacheKey = `nearby:${isbn13}:${altKey}:${lat.toFixed(2)},${lng.toFixed(2)}:${offset}:${limit}:${radiusKm ?? "all"}:${keyword || "-"}`;
  const cached = getCached(cacheKey);
  if (cached) {
    recordExternalApiCall({
      provider: "data4library",
      endpoint: "libSrchByBook",
      cached: true,
    });
    return res.json(cached);
  }

  try {
    const region = await resolveRegionByKakao(lat, lng);
    if (!region?.regionCode) {
      return res.status(422).json({
        code: "region_not_resolved",
        error: "현재 위치의 대한민국 행정구역을 확인할 수 없습니다.",
      });
    }

    const holdingResults = await Promise.allSettled(
      candidateIsbns.map(async (candidateIsbn) => ({
        isbn: candidateIsbn,
        libs: await fetchLibrariesHoldingBook(
          data4LibKey,
          candidateIsbn,
          region.regionCode,
        ),
      })),
    );

    const firstResult = holdingResults[0];
    const hasAnySuccess = holdingResults.some(
      (item) => item.status === "fulfilled",
    );
    if (!hasAnySuccess && firstResult?.status === "rejected") {
      throw firstResult.reason;
    }

    // 대표 ISBN 소장 도서관을 최우선으로 하고, 없으면 동일 출판사 다른 판본 소장 도서관 병합
    const mergedLibMap = new Map();
    for (const settled of holdingResults) {
      if (settled.status !== "fulfilled") continue;
      const { isbn: matchedIsbn, libs } = settled.value;
      const isAlternateEdition = matchedIsbn !== isbn13;

      for (const lib of libs) {
        const libCode = String(lib.libCode || "");
        if (!libCode || mergedLibMap.has(libCode)) continue;

        const libLat = Number(lib.latitude);
        const libLng = Number(lib.longitude);
        if (!Number.isFinite(libLat) || !Number.isFinite(libLng)) continue;

        mergedLibMap.set(libCode, {
          libCode,
          libName: String(lib.libName || ""),
          address: String(lib.address || ""),
          latitude: libLat,
          longitude: libLng,
          tel: normalizeOptionalString(lib.tel),
          operatingTime: normalizeOptionalString(lib.operatingTime),
          closed: normalizeOptionalString(lib.closed),
          homepage: normalizeOptionalString(lib.homepage),
          distanceMeters: calculateDistanceMeters(lat, lng, libLat, libLng),
          matchedIsbn,
          isAlternateEdition,
        });
      }
    }

    const maxDistanceMeters = radiusKm !== null ? radiusKm * 1000 : null;

    const sortedHoldingLibs = Array.from(mergedLibMap.values()).sort(
      (a, b) => a.distanceMeters - b.distanceMeters,
    );

    const totalWithin5km = sortedHoldingLibs.filter(
      (lib) => lib.distanceMeters <= 5_000,
    ).length;

    const filteredHoldingLibs = sortedHoldingLibs.filter((lib) => {
      if (
        maxDistanceMeters !== null &&
        lib.distanceMeters > maxDistanceMeters
      ) {
        return false;
      }
      if (keyword) {
        const nameMatch = lib.libName.toLowerCase().includes(keyword);
        const addrMatch = lib.address.toLowerCase().includes(keyword);
        if (!nameMatch && !addrMatch) return false;
      }
      return true;
    });

    const totalCount = filteredHoldingLibs.length;
    const nearestLibs = filteredHoldingLibs.slice(offset, offset + limit);
    const hasMore = offset + nearestLibs.length < totalCount;

    const enriched = await Promise.all(
      nearestLibs.map(async (lib) => {
        const [existRes, callRes] = await Promise.allSettled([
          fetchBookExist(data4LibKey, lib.libCode, lib.matchedIsbn),
          fetchHoldingCallInfo(data4LibKey, lib.libCode, lib.matchedIsbn),
        ]);

        const exist = existRes.status === "fulfilled" ? existRes.value : null;
        const call = callRes.status === "fulfilled" ? callRes.value : null;

        return {
          libCode: lib.libCode,
          libName: lib.libName,
          address: lib.address,
          latitude: lib.latitude,
          longitude: lib.longitude,
          tel: lib.tel,
          operatingTime: lib.operatingTime,
          closed: lib.closed,
          distanceMeters: lib.distanceMeters,
          hasBook: exist?.hasBook ?? true,
          loanAvailable: exist?.loanAvailable ?? null,
          shelfLocation: call?.shelfLocation ?? null,
          callNumber: call?.callNumber ?? null,
          homepage: lib.homepage,
          isAlternateEdition: lib.isAlternateEdition,
        };
      }),
    );

    const payload = {
      mode: "live",
      isbn13,
      regionLabel: [region.sido, region.gungu].filter(Boolean).join(" "),
      asOf: "대출 가능 여부는 전일 기준입니다.",
      totalWithin5km,
      totalCount,
      hasMore,
      libraries: enriched,
    };

    setCached(cacheKey, payload);
    return res.json(payload);
  } catch (err) {
    if (err?.name === "TimeoutError") {
      return res.status(504).json({
        code: "upstream_timeout",
        error: "도서관 정보 조회 시간이 초과되었습니다.",
      });
    }
    console.error(
      "[nearbyLibraryRoute] Failed to fetch nearby libraries:",
      err,
    );
    return res.status(502).json({
      code: err?.code || "upstream_error",
      error:
        err?.code && err?.message
          ? `도서관 정보나루 오류: ${err.message}`
          : "근처 도서관 정보를 불러오지 못했습니다.",
    });
  }
});
