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
  libraries: NearbyLibraryItem[];
}

export function extractIsbn13(rawIsbn?: string): string {
  if (!rawIsbn) return "";
  const tokens = rawIsbn
    .split(/[\s,;]+/)
    .map((token) => token.replace(/[^0-9Xx]/g, ""))
    .filter(Boolean);
  return tokens.find((token) => /^\d{13}$/.test(token)) ?? "";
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
  lat: number;
  lng: number;
  limit?: number;
  radiusKm?: number;
  signal?: AbortSignal;
}): Promise<NearbyLibrariesResponse> {
  const url = new URL("/api/libraries/nearby", API_BASE_URL);
  url.searchParams.set("isbn", params.isbn13);
  url.searchParams.set("lat", String(params.lat));
  url.searchParams.set("lng", String(params.lng));
  if (params.limit) {
    url.searchParams.set("limit", String(params.limit));
  }
  if (params.radiusKm) {
    url.searchParams.set("radiusKm", String(params.radiusKm));
  }

  return fetchJson<NearbyLibrariesResponse>(
    url,
    { signal: params.signal },
    "근처 도서관 조회",
  );
}
