import { updateUserBook } from "@/features/books/detail/api/userBookApi";
import type { UpdateUserBookPatch } from "@/features/books/detail/lib/types";
import { registerBookForAuthenticatedUser } from "@/features/books/search/lib/registerBook";
import type { SearchBook } from "@/features/books/search/lib/types";
import { createLibraryFolder } from "@/features/home/api/libraryFolderApi";
import type { LibraryFolder, UserBookWithInfo } from "@/shared/types/db";
import { clearGuestData, readGuestData, writeGuestData } from "./guestStorage";

export type GuestMigrationResult = {
  migratedBooks: number;
  skippedBooks: number;
  migratedFolders: number;
  failedBooks: number;
};

const EMPTY_RESULT: GuestMigrationResult = {
  migratedBooks: 0,
  skippedBooks: 0,
  migratedFolders: 0,
  failedBooks: 0,
};

let inFlightMigration: Promise<GuestMigrationResult> | null = null;

function toSearchBook(record: UserBookWithInfo): SearchBook {
  return {
    title: record.book.title,
    author: record.book.author,
    image: record.book.thumbnail ?? "",
    publisher: record.book.publisher ?? "",
    isbn: record.book.isbn ?? undefined,
    pageCount: record.book.page_count ?? undefined,
    description: record.book.description ?? undefined,
    kdcCode: record.book.kdc_code ?? undefined,
    genre: record.book.genre ?? undefined,
    source: "kakao",
  };
}

function buildDetailPatch(
  record: UserBookWithInfo,
): UpdateUserBookPatch | null {
  const patch: UpdateUserBookPatch = {};

  if (record.status !== "to_read") {
    patch.status = record.status;
  }
  if (record.start_date !== null) {
    patch.start_date = record.start_date;
  }
  if (record.end_date !== null) {
    patch.end_date = record.end_date;
  }
  if (record.current_page !== null) {
    patch.current_page = record.current_page;
  }
  if (record.rating !== null) {
    patch.rating = record.rating;
  }
  if (record.notes_md !== null && record.notes_md.trim().length > 0) {
    patch.notes_md = record.notes_md;
  }
  if (record.page_count_override !== null) {
    patch.page_count_override = record.page_count_override;
  }

  return Object.keys(patch).length > 0 ? patch : null;
}

async function runMigration(): Promise<GuestMigrationResult> {
  const data = readGuestData();
  if (data.books.length === 0) {
    if (data.folders.length > 0) {
      clearGuestData();
    }
    return EMPTY_RESULT;
  }

  // 등록 순서(오래된 것부터)대로 이관해 최신 순서를 자연스럽게 유지
  const orderedBooks = [...data.books].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );

  const guestBookIdToServerId = new Map<string, string>();
  const remainingBooks: UserBookWithInfo[] = [];

  let migratedBooks = 0;
  let skippedBooks = 0;
  let failedBooks = 0;

  for (const guestBook of orderedBooks) {
    try {
      const { userBookId, isNew } = await registerBookForAuthenticatedUser(
        toSearchBook(guestBook),
      );
      guestBookIdToServerId.set(guestBook.id, userBookId);

      if (isNew) {
        const patch = buildDetailPatch(guestBook);
        if (patch) {
          await updateUserBook(userBookId, patch);
        }
        migratedBooks += 1;
      } else {
        skippedBooks += 1;
      }
    } catch (error) {
      console.error("[migrateGuestData] Failed to migrate guest book:", error);
      failedBooks += 1;
      remainingBooks.push(guestBook);
    }
  }

  let migratedFolders = 0;
  const remainingFolders: LibraryFolder[] = [];

  for (const folder of data.folders) {
    const memberGuestBooks = data.books.filter(
      (book) => book.folder_id === folder.id,
    );
    const mappedBookIds = memberGuestBooks
      .map((book) => guestBookIdToServerId.get(book.id))
      .filter((id): id is string => Boolean(id));

    if (mappedBookIds.length === 0) {
      if (
        memberGuestBooks.some((book) =>
          remainingBooks.some((rem) => rem.id === book.id),
        )
      ) {
        remainingFolders.push(folder);
      }
      continue;
    }

    const mappedCoverId =
      (folder.cover_user_book_id
        ? guestBookIdToServerId.get(folder.cover_user_book_id)
        : undefined) ?? mappedBookIds[0];

    try {
      await createLibraryFolder({
        name: folder.name,
        userBookIds: mappedBookIds,
        coverUserBookId: mappedCoverId,
      });
      migratedFolders += 1;
    } catch (error) {
      console.error(
        "[migrateGuestData] Failed to migrate guest folder:",
        error,
      );
    }
  }

  if (remainingBooks.length === 0) {
    clearGuestData();
  } else {
    writeGuestData({
      version: 1,
      books: remainingBooks,
      folders: remainingFolders,
    });
  }

  return {
    migratedBooks,
    skippedBooks,
    migratedFolders,
    failedBooks,
  };
}

export function migrateGuestDataToAccount(): Promise<GuestMigrationResult> {
  if (!inFlightMigration) {
    inFlightMigration = runMigration().finally(() => {
      inFlightMigration = null;
    });
  }
  return inFlightMigration;
}
