import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";
import { fetchJson } from "@/shared/utils/fetchJson";

export type DiscoverMode = "live" | "demo";

export interface DiscoverBookItem {
  rank: number;
  title: string;
  author: string;
  publisher: string;
  isbn13: string;
  image: string;
  kdcCode: string;
  genre: string;
  loanCount?: number | null;
  reason?: string | null;
}

export interface DiscoverBooksResponse {
  mode: DiscoverMode;
  notice?: string;
  kdc: string | null;
  items: DiscoverBookItem[];
}

export interface BookGenreEntry {
  kdcCode: string;
  genre: string;
}

export interface BookGenresResponse {
  mode: DiscoverMode;
  notice?: string;
  genres: Record<string, BookGenreEntry | null>;
}

export async function fetchPopularBooks(
  kdc?: string,
  signal?: AbortSignal,
): Promise<DiscoverBooksResponse> {
  const url = new URL("/api/books/popular", API_BASE_URL);
  if (kdc) {
    url.searchParams.set("kdc", kdc);
  }

  return fetchJson<DiscoverBooksResponse>(
    url,
    { signal },
    "인기 대출 도서 조회",
  );
}

export async function fetchRecommendedBooks(
  kdc?: string,
  isbn?: string,
  signal?: AbortSignal,
): Promise<DiscoverBooksResponse> {
  const url = new URL("/api/books/recommended", API_BASE_URL);
  if (kdc) {
    url.searchParams.set("kdc", kdc);
  }
  if (isbn) {
    url.searchParams.set("isbn", isbn);
  }

  return fetchJson<DiscoverBooksResponse>(url, { signal }, "추천 도서 조회");
}

export async function fetchBookGenresByIsbns(
  isbns: string[],
  signal?: AbortSignal,
): Promise<BookGenresResponse> {
  const normalized = Array.from(
    new Set(
      isbns
        .map((isbn) => isbn.replace(/[^0-9Xx]/g, "").trim())
        .filter((isbn) => /^\d{13}$/.test(isbn)),
    ),
  );

  if (normalized.length === 0) {
    return { mode: "demo", genres: {} };
  }

  const url = new URL("/api/books/genres", API_BASE_URL);
  url.searchParams.set("isbns", normalized.join(","));

  return fetchJson<BookGenresResponse>(url, { signal }, "도서 장르 조회");
}
