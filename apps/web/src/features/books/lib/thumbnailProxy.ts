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
 * 계절 리캡 3D 책장·풀스크린 포스터 등 큰 표지 영역에서 저해상도 CDN URL을
 * 가능한 한 고해상도 버전으로 업그레이드합니다.
 */
export function toHighResThumbnailSrc(src: string | null | undefined): string {
  const direct = toDirectThumbnailSrc(src);
  if (!direct) return "";

  try {
    const parsed = new URL(direct);
    const host = parsed.hostname.toLowerCase();

    if (
      host.endsWith("kakaocdn.net") &&
      /\/thumb\/R\d+x\d+(?:\.q\d+)?(?=\/|$)/i.test(parsed.pathname)
    ) {
      parsed.pathname = parsed.pathname.replace(
        /\/thumb\/R\d+x\d+(?:\.q\d+)?(?=\/|$)/i,
        "/thumb/R480x720.q90",
      );
      return parsed.toString();
    }

    if (
      host === "books.google.com" &&
      parsed.pathname.startsWith("/books/content")
    ) {
      parsed.searchParams.set("zoom", "2");
      if (parsed.searchParams.get("edge")?.toLowerCase() === "curl") {
        parsed.searchParams.delete("edge");
      }
      return parsed.toString();
    }

    if (host.includes("bookthumb-phinf") || host.includes("shopping-phinf")) {
      if (parsed.searchParams.get("type")?.toLowerCase() === "m1") {
        parsed.searchParams.delete("type");
      }
      return parsed.toString();
    }
  } catch {
    return direct;
  }

  return direct;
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
