import { clearGuestData, hasGuestData, readGuestData } from "./guestStorage";
import {
  createLibraryFolder,
  registerBookForAuthenticatedUser,
  updateUserBook,
} from "@/src/features/books/api/bookApi";

export interface MigrationResult {
  migratedBooks: number;
  migratedFolders: number;
}

export async function migrateGuestDataToAccount(): Promise<MigrationResult | null> {
  if (!(await hasGuestData())) {
    return null;
  }

  const guestData = await readGuestData();
  const idMap = new Map<string, string>();
  let migratedBooks = 0;

  for (const guestBook of guestData.books) {
    try {
      const result = await registerBookForAuthenticatedUser({
        title: guestBook.book.title,
        author: guestBook.book.author,
        image: guestBook.book.thumbnail ?? "",
        publisher: guestBook.book.publisher ?? undefined,
        isbn: guestBook.book.isbn ?? undefined,
        pageCount: guestBook.book.page_count ?? undefined,
        description: guestBook.book.description ?? undefined,
        kdcCode: guestBook.book.kdc_code ?? undefined,
        genre: guestBook.book.genre ?? undefined,
        source: "kakao",
      });

      idMap.set(guestBook.id, result.userBookId);
      migratedBooks += 1;

      if (result.isNew) {
        await updateUserBook(result.userBookId, {
          status: guestBook.status,
          start_date: guestBook.start_date,
          end_date: guestBook.end_date,
          current_page: guestBook.current_page,
          page_count_override: guestBook.page_count_override,
          rating: guestBook.rating,
          notes_md: guestBook.notes_md,
        });
      }
    } catch {
      // 개별 도서 이관 실패 시 나머지 이관 계속 진행
    }
  }

  let migratedFolders = 0;
  for (const folder of guestData.folders) {
    const memberIds = guestData.books
      .filter((b) => b.folder_id === folder.id)
      .map((b) => idMap.get(b.id))
      .filter((id): id is string => Boolean(id));

    if (memberIds.length === 0) continue;
    const coverId =
      (folder.cover_user_book_id && idMap.get(folder.cover_user_book_id)) ||
      memberIds[0];

    try {
      await createLibraryFolder({
        name: folder.name,
        userBookIds: memberIds,
        coverUserBookId: coverId,
      });
      migratedFolders += 1;
    } catch {
      // 폴더 이관 실패 무시
    }
  }

  await clearGuestData();
  return { migratedBooks, migratedFolders };
}
