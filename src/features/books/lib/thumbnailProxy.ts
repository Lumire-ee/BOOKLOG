import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";

function isDirectStorageThumbnail(src: string): boolean {
  try {
    const parsed = new URL(src);
    return (
      parsed.protocol === "https:" &&
      parsed.hostname.endsWith(".supabase.co") &&
      parsed.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

export function toProxiedThumbnailSrc(src: string | null | undefined, _w = 0) {
  void _w;
  if (!src) return "";
  if (isDirectStorageThumbnail(src)) return src;
  const url = new URL("/api/thumb", API_BASE_URL);
  url.searchParams.set("src", src);
  return url.toString();
}

/**
 * 검색·추천 등 탐색 단계에서는 백엔드/Storage 업로드를 거치지 않고
 * 원본 HTTPS CDN에서 직접 로드해 50~150ms 내에 표시합니다.
 */
export function toDirectThumbnailSrc(src: string | null | undefined): string {
  if (!src) return "";
  const trimmed = src.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("http://")) {
    return `https://${trimmed.slice("http://".length)}`;
  }
  return trimmed;
}

/**
 * 직접 로드 실패(403 핫링크 차단 등 예외 케이스) 시 1회만 /api/thumb 프록시로 폴백합니다.
 */
export function fallbackToProxiedThumbnail(
  img: HTMLImageElement,
  rawSrc: string | null | undefined,
): boolean {
  if (!rawSrc || img.dataset.proxyFallback === "1") return false;
  const proxied = toProxiedThumbnailSrc(rawSrc);
  if (!proxied || proxied === img.src) return false;
  img.dataset.proxyFallback = "1";
  img.src = proxied;
  return true;
}
