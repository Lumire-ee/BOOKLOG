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
