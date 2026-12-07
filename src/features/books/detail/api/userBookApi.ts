import { supabase } from "@/lib/supabaseClient";
import {
  deleteGuestBook,
  getGuestBookDetail,
  isGuestBookId,
  updateGuestBook,
} from "@/features/guest/lib/guestStorage";
import type { UserBookWithInfo } from "@/shared/types/db";
import type { UpdateUserBookPatch } from "@/features/books/detail/lib/types";
import { fetchJson } from "@/shared/utils/fetchJson";
import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";

async function getAuthHeaders() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error("로그인이 필요합니다.");
  }

  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

export async function fetchUserBookDetail(userBookId: string) {
  if (isGuestBookId(userBookId)) {
    const guestBook = getGuestBookDetail(userBookId);
    if (!guestBook) {
      throw new Error("도서 정보를 찾을 수 없습니다.");
    }
    return guestBook;
  }

  const headers = await getAuthHeaders();
  const url = new URL(`/api/user-books/${userBookId}`, API_BASE_URL);

  return fetchJson<UserBookWithInfo>(
    url,
    { headers },
    "Fetch user book detail",
  );
}

export async function updateUserBook(
  userBookId: string,
  patch: UpdateUserBookPatch,
) {
  if (isGuestBookId(userBookId)) {
    return updateGuestBook(userBookId, patch);
  }

  const headers = await getAuthHeaders();
  const url = new URL(`/api/user-books/${userBookId}`, API_BASE_URL);

  return fetchJson<UserBookWithInfo>(
    url,
    {
      method: "PATCH",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(patch),
    },
    "Update user book",
  );
}

const USER_BOOK_LIST_SELECT = `
  id,
  user_id,
  book_id,
  folder_id,
  status,
  start_date,
  end_date,
  current_page,
  rating,
  created_at,
  page_count_override,
  book:books(
    id,
    isbn,
    title,
    author,
    thumbnail,
    publisher,
    page_count,
    kdc_code,
    genre,
    created_at
  )
`;

const USER_BOOK_LIST_FALLBACK_SELECT = `
  id,
  user_id,
  book_id,
  folder_id,
  status,
  start_date,
  end_date,
  current_page,
  rating,
  created_at,
  page_count_override,
  book:books(
    id,
    isbn,
    title,
    author,
    thumbnail,
    publisher,
    page_count,
    created_at
  )
`;

function isMissingColumnError(
  error: { code?: string; message?: string } | null,
): boolean {
  if (!error) return false;
  if (error.code === "42703") return true;
  return (
    typeof error.message === "string" && /does not exist/i.test(error.message)
  );
}

const METADATA_FALLBACK_KEY = "booklog:books-meta-fallback";
let preferFallbackSelect = false;

function shouldUseFallbackSelect(): boolean {
  if (preferFallbackSelect) return true;
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(METADATA_FALLBACK_KEY) === "1";
  } catch {
    return false;
  }
}

function markFallbackSelect() {
  preferFallbackSelect = true;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(METADATA_FALLBACK_KEY, "1");
  } catch {
    // ignore
  }
}

export async function fetchUserBooks(userId: string) {
  if (shouldUseFallbackSelect()) {
    const fallbackResult = await supabase
      .from("user_books")
      .select(USER_BOOK_LIST_FALLBACK_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (fallbackResult.error) throw fallbackResult.error;
    return (fallbackResult.data ?? []) as unknown as UserBookWithInfo[];
  }

  const { data, error } = await supabase
    .from("user_books")
    .select(USER_BOOK_LIST_SELECT)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error && isMissingColumnError(error)) {
    markFallbackSelect();
    const fallbackResult = await supabase
      .from("user_books")
      .select(USER_BOOK_LIST_FALLBACK_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (fallbackResult.error) throw fallbackResult.error;
    return (fallbackResult.data ?? []) as unknown as UserBookWithInfo[];
  }

  if (error) throw error;

  return (data ?? []) as unknown as UserBookWithInfo[];
}

export async function deleteUserBook(userBookId: string) {
  if (isGuestBookId(userBookId)) {
    deleteGuestBook(userBookId);
    return;
  }

  const headers = await getAuthHeaders();
  const url = new URL(`/api/user-books/${userBookId}`, API_BASE_URL);

  await fetchJson<void>(
    url,
    {
      method: "DELETE",
      headers,
    },
    "Delete user book",
  );
}
