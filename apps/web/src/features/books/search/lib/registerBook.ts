import { supabase } from "@/lib/supabaseClient";
import { addGuestBook } from "@/features/guest/lib/guestStorage";
import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";
import type { SearchBook } from "./types";

export type AddBookToUserResult = {
  userBookId: string;
  isNew: boolean;
};

export type BookEnrichResult = {
  updated: boolean;
  pageCount?: number | null;
};

export type RegisterBookOptions = {
  onMetadataEnriched?: (result: BookEnrichResult) => void;
};

async function enrichBookMetadataInBackground(
  userBookId: string,
  book: SearchBook,
  onMetadataEnriched?: (result: BookEnrichResult) => void,
): Promise<void> {
  const description = book.description?.trim() || undefined;
  const kdcCode = book.kdcCode?.trim() || undefined;
  const genre = book.genre?.trim() || undefined;
  const needsPageCount =
    !(book.pageCount && book.pageCount > 0) &&
    Boolean(book.isbn?.trim() || book.altIsbns?.length);

  if (!description && !kdcCode && !genre && !needsPageCount) return;

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return;

    const response = await fetch(`${API_BASE_URL}/api/books/enrich`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userBookId,
        isbn: book.isbn,
        altIsbns: book.altIsbns,
        description,
        kdcCode,
        genre,
      }),
    });

    if (!response.ok) return;

    const payload = (await response.json().catch(() => null)) as {
      updated?: unknown;
      pageCount?: unknown;
    } | null;

    const pageCount =
      typeof payload?.pageCount === "number" ? payload.pageCount : null;

    if (payload?.updated === true || pageCount !== null) {
      onMetadataEnriched?.({
        updated: Boolean(payload?.updated),
        pageCount,
      });
    }
  } catch {
    // 메타데이터 보강 실패는 책 등록 흐름에 영향을 주지 않도록 무시
  }
}

export async function registerBookForAuthenticatedUser(
  book: SearchBook,
  options?: RegisterBookOptions,
): Promise<AddBookToUserResult> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error("로그인이 필요합니다.");
  }

  const { data, error } = await supabase.rpc("add_book_to_user", {
    p_isbn: book.isbn ?? null,
    p_title: book.title,
    p_author: book.author,
    p_thumbnail: book.image ?? null,
    p_publisher: book.publisher ?? null,
    p_page_count: book.pageCount ?? null,
  });

  if (error) throw error;

  if (!data || typeof data !== "object") {
    throw new Error("책 등록에 실패했습니다.");
  }

  const result = data as AddBookToUserResult;

  if (!result.userBookId) {
    throw new Error("userBookId가 없습니다.");
  }

  void enrichBookMetadataInBackground(
    result.userBookId,
    book,
    options?.onMetadataEnriched,
  );

  return result;
}

export async function registerBook(
  book: SearchBook,
  options?: RegisterBookOptions,
): Promise<AddBookToUserResult> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session?.user) {
    return addGuestBook(book);
  }

  return registerBookForAuthenticatedUser(book, options);
}
