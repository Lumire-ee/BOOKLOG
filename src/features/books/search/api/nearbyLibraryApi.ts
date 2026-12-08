import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";
import { fetchJson } from "@/shared/utils/fetchJson";

export interface NearbyLibraryItem {
  libCode: string;
  libName: string;
  address: string;
  distanceMeters: number;
  hasBook: boolean;
  loanAvailable: boolean | null;
  shelfLocation: string | null;
  callNumber: string | null;
  homepage: string | null;
  isAlternateEdition?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  tel?: string | null;
  operatingTime?: string | null;
  closed?: string | null;
}

export interface NearbyLibrariesResponse {
  mode: "live" | "demo";
  isbn13: string;
  regionLabel: string;
  asOf: string;
  totalWithin5km?: number;
  totalCount?: number;
  hasMore?: boolean;
  libraries: NearbyLibraryItem[];
}

function isValidIsbn10(isbn10: string): boolean {
  if (!/^\d{9}[\dX]$/.test(isbn10)) return false;
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const ch = isbn10[i];
    const value = ch === "X" ? 10 : Number(ch);
    sum += value * (10 - i);
  }
  return sum % 11 === 0;
}

export function convertIsbn10To13(rawIsbn10: string): string {
  const cleaned = rawIsbn10.replace(/[^0-9Xx]/g, "").toUpperCase();
  if (!isValidIsbn10(cleaned)) return "";

  const prefix12 = `978${cleaned.slice(0, 9)}`;
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    sum += Number(prefix12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return `${prefix12}${checkDigit}`;
}

export function extractIsbn13(rawIsbn?: string): string {
  if (!rawIsbn) return "";
  const tokens = rawIsbn
    .split(/[\s,;]+/)
    .map((token) => token.replace(/[^0-9Xx]/g, "").toUpperCase())
    .filter(Boolean);

  const direct13 = tokens.find((token) => /^\d{13}$/.test(token));
  if (direct13) return direct13;

  for (const token of tokens) {
    const converted = convertIsbn10To13(token);
    if (converted) return converted;
  }

  return "";
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "";
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

export function buildKakaoMapUrl(
  libName: string,
  lat?: number | null,
  lng?: number | null,
): string | null {
  if (
    typeof lat !== "number" ||
    typeof lng !== "number" ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  ) {
    return null;
  }
  return `https://map.kakao.com/link/map/${encodeURIComponent(libName)},${lat},${lng}`;
}

export async function fetchNearbyLibraries(params: {
  isbn13: string;
  altIsbns?: string[];
  lat: number;
  lng: number;
  limit?: number;
  offset?: number;
  radiusKm?: number;
  keyword?: string;
  signal?: AbortSignal;
}): Promise<NearbyLibrariesResponse> {
  const url = new URL("/api/libraries/nearby", API_BASE_URL);
  url.searchParams.set("isbn", params.isbn13);
  if (params.altIsbns && params.altIsbns.length > 0) {
    url.searchParams.set("altIsbns", params.altIsbns.slice(0, 4).join(","));
  }
  url.searchParams.set("lat", String(params.lat));
  url.searchParams.set("lng", String(params.lng));
  if (params.limit) {
    url.searchParams.set("limit", String(params.limit));
  }
  if (typeof params.offset === "number" && params.offset > 0) {
    url.searchParams.set("offset", String(params.offset));
  }
  if (params.radiusKm) {
    url.searchParams.set("radiusKm", String(params.radiusKm));
  }
  if (params.keyword?.trim()) {
    url.searchParams.set("keyword", params.keyword.trim());
  }

  return fetchJson<NearbyLibrariesResponse>(
    url,
    { signal: params.signal },
    "근처 도서관 조회",
  );
}
