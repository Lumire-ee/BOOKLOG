import { fetchApiJson } from "@/src/lib/apiClient";
import { supabase } from "@/src/lib/supabase";
import {
  addGuestBook,
  createGuestFolder,
  deleteGuestBooks,
  deleteGuestFolder,
  getGuestBookDetail,
  getGuestBooks,
  getGuestFolders,
  isGuestBookId,
  isGuestFolderId,
  moveGuestBooks,
  renameGuestFolder,
  updateGuestBook,
} from "@/src/features/guest/guestStorage";
import type {
  LibraryFolder,
  SearchBook,
  UpdateUserBookPatch,
  UserBookWithInfo,
} from "@/src/types/db";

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

let preferFallbackSelect = false;

function isMissingColumnError(
  error: { code?: string; message?: string } | null,
): boolean {
  if (!error) return false;
  if (error.code === "42703") return true;
  return (
    typeof error.message === "string" && /does not exist/i.test(error.message)
  );
}

export async function fetchUserBooks(
  userId: string | null,
): Promise<UserBookWithInfo[]> {
  if (!userId) {
    return getGuestBooks();
  }

  const selectQuery = preferFallbackSelect
    ? USER_BOOK_LIST_FALLBACK_SELECT
    : USER_BOOK_LIST_SELECT;

  const { data, error } = await supabase
    .from("user_books")
    .select(selectQuery)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error && !preferFallbackSelect && isMissingColumnError(error)) {
    preferFallbackSelect = true;
    const retry = await supabase
      .from("user_books")
      .select(USER_BOOK_LIST_FALLBACK_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (retry.error) throw retry.error;
    return ((retry.data ?? []) as unknown as UserBookWithInfo[]).map((row) => ({
      ...row,
      notes_md: row.notes_md ?? null,
    }));
  }

  if (error) throw error;
  return ((data ?? []) as unknown as UserBookWithInfo[]).map((row) => ({
    ...row,
    notes_md: row.notes_md ?? null,
  }));
}

export async function fetchUserBookDetail(
  userBookId: string,
): Promise<UserBookWithInfo> {
  if (isGuestBookId(userBookId)) {
    const guestBook = await getGuestBookDetail(userBookId);
    if (!guestBook) throw new Error("도서 정보를 찾을 수 없습니다.");
    return guestBook;
  }

  // notes_md 서버사이드 복호화를 위해 반드시 백엔드 API 경유
  return fetchApiJson<UserBookWithInfo>(
    `/api/user-books/${encodeURIComponent(userBookId)}`,
    { method: "GET" },
    true,
  );
}

export async function updateUserBook(
  userBookId: string,
  patch: UpdateUserBookPatch,
): Promise<UserBookWithInfo> {
  if (isGuestBookId(userBookId)) {
    return updateGuestBook(userBookId, patch);
  }

  // notes_md 서버사이드 암호화를 위해 반드시 백엔드 API 경유
  return fetchApiJson<UserBookWithInfo>(
    `/api/user-books/${encodeURIComponent(userBookId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    },
    true,
  );
}

async function enrichBookMetadataInBackground(
  userBookId: string,
  book: SearchBook,
): Promise<void> {
  const description = book.description?.trim() || undefined;
  const kdcCode = book.kdcCode?.trim() || undefined;
  const genre = book.genre?.trim() || undefined;
  if (!description && !kdcCode && !genre) return;

  try {
    await fetchApiJson(
      "/api/books/enrich",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userBookId,
          isbn: book.isbn,
          description,
          kdcCode,
          genre,
        }),
      },
      true,
    );
  } catch {
    // 메타데이터 보강 실패는 등록 흐름에 영향 없음
  }
}

export async function registerBookForAuthenticatedUser(
  book: SearchBook,
): Promise<{ userBookId: string; isNew: boolean }> {
  const { data, error } = await supabase.rpc("add_book_to_user", {
    p_isbn: book.isbn ?? null,
    p_title: book.title,
    p_author: book.author,
    p_thumbnail: book.image || null,
    p_publisher: book.publisher ?? null,
    p_page_count: book.pageCount ?? null,
  });

  if (error) throw error;
  const result = data as { userBookId?: string; isNew?: boolean } | null;
  if (!result?.userBookId) {
    throw new Error("책 등록에 실패했습니다.");
  }

  void enrichBookMetadataInBackground(result.userBookId, book);
  return { userBookId: result.userBookId, isNew: Boolean(result.isNew) };
}

export async function registerBook(
  book: SearchBook,
): Promise<{ userBookId: string; isNew: boolean }> {
  const { data } = await supabase.auth.getSession();
  if (!data.session?.user) {
    return addGuestBook(book);
  }
  return registerBookForAuthenticatedUser(book);
}

interface KakaoApiBookItem {
  title?: string;
  author?: string;
  image?: string;
  description?: string;
  publisher?: string;
  isbn?: string;
}

function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, "").trim();
}

function parseKakaoIsbn(raw?: string): string | undefined {
  if (!raw) return undefined;
  const tokens = raw
    .split(/\s+/)
    .map((t) => t.replace(/[^0-9Xx]/g, ""))
    .filter(Boolean);
  return tokens.find((t) => t.length === 13) ?? tokens[0];
}

export async function searchBooks(
  query: string,
  signal?: AbortSignal,
): Promise<SearchBook[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const data = await fetchApiJson<{ items?: KakaoApiBookItem[] }>(
    `/api/books?query=${encodeURIComponent(trimmed)}`,
    signal ? { signal } : undefined,
    false,
  );

  return (data.items ?? [])
    .filter((item) => Boolean(item.title?.trim()))
    .map((item) => ({
      title: stripHtml(item.title ?? ""),
      author: item.author?.trim() || "저자 미상",
      image: item.image ?? "",
      description: item.description ? stripHtml(item.description) : undefined,
      publisher: item.publisher?.trim() || undefined,
      isbn: parseKakaoIsbn(item.isbn),
      source: "kakao" as const,
    }));
}

export async function fetchLibraryFolders(
  userId: string | null,
): Promise<LibraryFolder[]> {
  if (!userId) {
    return getGuestFolders();
  }

  const { data, error } = await supabase
    .from("library_folders")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as LibraryFolder[];
}

export async function createLibraryFolder(params: {
  name: string;
  userBookIds: string[];
  coverUserBookId: string;
}): Promise<string> {
  if (
    params.userBookIds.some((id) => isGuestBookId(id)) ||
    isGuestBookId(params.coverUserBookId)
  ) {
    return createGuestFolder(params);
  }

  const { data, error } = await supabase.rpc("create_library_folder", {
    p_name: params.name.trim(),
    p_user_book_ids: params.userBookIds,
    p_cover_user_book_id: params.coverUserBookId,
  });
  if (error) throw error;
  return data as string;
}

export async function moveLibraryBooks(params: {
  userBookIds: string[];
  targetFolderId: string | null;
}): Promise<number> {
  if (
    params.userBookIds.some((id) => isGuestBookId(id)) ||
    isGuestFolderId(params.targetFolderId)
  ) {
    return moveGuestBooks(params);
  }

  const { data, error } = await supabase.rpc("move_library_books", {
    p_user_book_ids: params.userBookIds,
    p_target_folder_id: params.targetFolderId,
  });
  if (error) throw error;
  return data as number;
}

export async function deleteLibraryBooks(
  userBookIds: string[],
): Promise<number> {
  if (userBookIds.some((id) => isGuestBookId(id))) {
    return deleteGuestBooks(userBookIds);
  }

  const { data, error } = await supabase.rpc("delete_library_books", {
    p_user_book_ids: userBookIds,
  });
  if (error) throw error;
  return data as number;
}

export async function renameLibraryFolder(params: {
  folderId: string;
  name: string;
}): Promise<void> {
  if (isGuestFolderId(params.folderId)) {
    await renameGuestFolder(params);
    return;
  }

  const { error } = await supabase
    .from("library_folders")
    .update({ name: params.name.trim() })
    .eq("id", params.folderId);
  if (error) throw error;
}

export async function deleteLibraryFolder(params: {
  folderId: string;
  deleteBooks: boolean;
}): Promise<void> {
  if (isGuestFolderId(params.folderId)) {
    await deleteGuestFolder(params);
    return;
  }

  const { error } = await supabase.rpc("delete_library_folder", {
    p_folder_id: params.folderId,
    p_delete_books: params.deleteBooks,
  });
  if (error) throw error;
}
