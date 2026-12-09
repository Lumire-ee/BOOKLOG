import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";
import { fetchJson } from "@/shared/utils/fetchJson";

interface BookDescriptionResponse {
  isbn13: string;
  description: string | null;
}

export async function fetchBookDescription(
  isbn13: string,
  signal?: AbortSignal,
): Promise<string | null> {
  const url = new URL("/api/books/description", API_BASE_URL);
  url.searchParams.set("isbn", isbn13);

  const data = await fetchJson<BookDescriptionResponse>(
    url,
    { signal },
    "책 소개 상세 조회",
  );
  return data.description?.trim() || null;
}
