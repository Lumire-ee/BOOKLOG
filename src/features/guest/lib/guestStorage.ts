import type { UpdateUserBookPatch } from "@/features/books/detail/lib/types";
import type { AddBookToUserResult } from "@/features/books/search/lib/registerBook";
import type { SearchBook } from "@/features/books/search/lib/types";
import type { LibraryFolder, UserBookWithInfo } from "@/shared/types/db";

export const GUEST_STORAGE_KEY = "booklog:guest-data:v1";
export const GUEST_USER_ID = "__guest__";
export const GUEST_BOOK_LIMIT = 3;

const GUEST_BOOK_ID_PREFIX = "guest-ub-";
const GUEST_FOLDER_ID_PREFIX = "guest-folder-";

export type GuestStorageData = {
  version: 1;
  books: UserBookWithInfo[];
  folders: LibraryFolder[];
};

const EMPTY_GUEST_DATA: GuestStorageData = {
  version: 1,
  books: [],
  folders: [],
};

export class GuestBookLimitError extends Error {
  readonly code = "GUEST_BOOK_LIMIT_REACHED" as const;
  readonly limit: number;

  constructor(limit: number = GUEST_BOOK_LIMIT) {
    super(
      `로그인 없이 최대 ${limit}권까지 등록할 수 있어요. 로그인하면 무제한으로 기록할 수 있습니다.`,
    );
    this.name = "GuestBookLimitError";
    this.limit = limit;
  }
}

export function isGuestBookLimitError(
  error: unknown,
): error is GuestBookLimitError {
  return (
    error instanceof GuestBookLimitError ||
    (typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "GUEST_BOOK_LIMIT_REACHED")
  );
}

export function isGuestBookId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.startsWith(GUEST_BOOK_ID_PREFIX);
}

export function isGuestFolderId(id: string | null | undefined): boolean {
  return typeof id === "string" && id.startsWith(GUEST_FOLDER_ID_PREFIX);
}

function createGuestId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}${crypto.randomUUID()}`;
  }
  return `${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeIsbn(isbn: string | null | undefined): string {
  if (!isbn) return "";
  return isbn.replace(/[^0-9Xx]/g, "").toUpperCase();
}

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function isSameBook(existing: UserBookWithInfo, incoming: SearchBook): boolean {
  const existingIsbn = normalizeIsbn(existing.book.isbn);
  const incomingIsbn = normalizeIsbn(incoming.isbn);

  if (existingIsbn && incomingIsbn) {
    return existingIsbn === incomingIsbn;
  }

  return (
    normalizeText(existing.book.title) === normalizeText(incoming.title) &&
    normalizeText(existing.book.author) === normalizeText(incoming.author)
  );
}

export function readGuestData(): GuestStorageData {
  if (typeof window === "undefined") return EMPTY_GUEST_DATA;

  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return EMPTY_GUEST_DATA;

    const parsed = JSON.parse(raw) as Partial<GuestStorageData> | null;
    if (!parsed || typeof parsed !== "object") return EMPTY_GUEST_DATA;

    const books = Array.isArray(parsed.books)
      ? (parsed.books as UserBookWithInfo[])
      : [];
    const folders = Array.isArray(parsed.folders)
      ? (parsed.folders as LibraryFolder[])
      : [];

    return {
      version: 1,
      books,
      folders,
    };
  } catch {
    return EMPTY_GUEST_DATA;
  }
}

export function writeGuestData(data: GuestStorageData): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearGuestData(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasGuestData(): boolean {
  const data = readGuestData();
  return data.books.length > 0 || data.folders.length > 0;
}

export function getGuestBooks(): UserBookWithInfo[] {
  const { books } = readGuestData();
  return [...books].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getGuestBookCount(): number {
  return readGuestData().books.length;
}

export function getGuestBookDetail(
  userBookId: string,
): UserBookWithInfo | null {
  const { books } = readGuestData();
  return books.find((item) => item.id === userBookId) ?? null;
}

export function addGuestBook(book: SearchBook): AddBookToUserResult {
  const data = readGuestData();

  const existing = data.books.find((item) => isSameBook(item, book));
  if (existing) {
    return {
      userBookId: existing.id,
      isNew: false,
    };
  }

  if (data.books.length >= GUEST_BOOK_LIMIT) {
    throw new GuestBookLimitError(GUEST_BOOK_LIMIT);
  }

  const now = new Date().toISOString();
  const userBookId = createGuestId(GUEST_BOOK_ID_PREFIX);
  const bookId = createGuestId("guest-book-");

  const nextRecord: UserBookWithInfo = {
    id: userBookId,
    user_id: GUEST_USER_ID,
    book_id: bookId,
    folder_id: null,
    status: "to_read",
    start_date: null,
    end_date: null,
    current_page: null,
    rating: null,
    notes_md: null,
    created_at: now,
    page_count_override: null,
    book: {
      id: bookId,
      isbn: book.isbn?.trim() || null,
      title: book.title,
      author: book.author,
      thumbnail: book.image?.trim() || null,
      publisher: book.publisher?.trim() || null,
      page_count: typeof book.pageCount === "number" ? book.pageCount : null,
      description: book.description?.trim() || null,
      kdc_code: book.kdcCode?.trim() || null,
      genre: book.genre?.trim() || null,
      created_at: now,
    },
  };

  writeGuestData({
    ...data,
    books: [nextRecord, ...data.books],
  });

  return {
    userBookId,
    isNew: true,
  };
}

export function updateGuestBook(
  userBookId: string,
  patch: UpdateUserBookPatch,
): UserBookWithInfo {
  const data = readGuestData();
  const index = data.books.findIndex((item) => item.id === userBookId);

  if (index === -1) {
    throw new Error("도서 정보를 찾을 수 없습니다.");
  }

  const current = data.books[index];
  const updated: UserBookWithInfo = {
    ...current,
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.start_date !== undefined ? { start_date: patch.start_date } : {}),
    ...(patch.end_date !== undefined ? { end_date: patch.end_date } : {}),
    ...(patch.current_page !== undefined
      ? { current_page: patch.current_page }
      : {}),
    ...(patch.rating !== undefined ? { rating: patch.rating } : {}),
    ...(patch.notes_md !== undefined ? { notes_md: patch.notes_md } : {}),
    ...(patch.page_count_override !== undefined
      ? { page_count_override: patch.page_count_override }
      : {}),
  };

  const nextBooks = [...data.books];
  nextBooks[index] = updated;

  writeGuestData({
    ...data,
    books: nextBooks,
  });

  return updated;
}

function reconcileFolderCovers(
  folders: LibraryFolder[],
  books: UserBookWithInfo[],
): LibraryFolder[] {
  return folders.map((folder) => {
    const folderBooks = books.filter((book) => book.folder_id === folder.id);
    const hasCurrentCover =
      folder.cover_user_book_id !== null &&
      folderBooks.some((book) => book.id === folder.cover_user_book_id);

    if (hasCurrentCover) return folder;

    return {
      ...folder,
      cover_user_book_id: folderBooks[0]?.id ?? null,
      updated_at: new Date().toISOString(),
    };
  });
}

export function deleteGuestBook(userBookId: string): void {
  const data = readGuestData();
  const nextBooks = data.books.filter((item) => item.id !== userBookId);
  const nextFolders = reconcileFolderCovers(data.folders, nextBooks);

  writeGuestData({
    ...data,
    books: nextBooks,
    folders: nextFolders,
  });
}

export function getGuestFolders(): LibraryFolder[] {
  const { folders } = readGuestData();
  return [...folders].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function createGuestFolder(params: {
  name: string;
  userBookIds: string[];
  coverUserBookId: string;
}): string {
  const trimmedName = params.name.trim();
  if (!trimmedName) {
    throw new Error("폴더 이름을 입력해주세요.");
  }

  const data = readGuestData();
  const now = new Date().toISOString();
  const folderId = createGuestId(GUEST_FOLDER_ID_PREFIX);
  const targetIdSet = new Set(params.userBookIds);

  const nextBooks = data.books.map((book) =>
    targetIdSet.has(book.id) ? { ...book, folder_id: folderId } : book,
  );

  const newFolder: LibraryFolder = {
    id: folderId,
    user_id: GUEST_USER_ID,
    name: trimmedName,
    cover_user_book_id: params.coverUserBookId || params.userBookIds[0] || null,
    created_at: now,
    updated_at: now,
  };

  writeGuestData({
    ...data,
    books: nextBooks,
    folders: [newFolder, ...data.folders],
  });

  return folderId;
}

export function moveGuestBooks(params: {
  userBookIds: string[];
  targetFolderId: string | null;
}): number {
  const data = readGuestData();
  const targetIdSet = new Set(params.userBookIds);
  let movedCount = 0;

  const nextBooks = data.books.map((book) => {
    if (!targetIdSet.has(book.id)) return book;
    movedCount += 1;
    return { ...book, folder_id: params.targetFolderId };
  });

  const nextFolders = reconcileFolderCovers(data.folders, nextBooks);

  writeGuestData({
    ...data,
    books: nextBooks,
    folders: nextFolders,
  });

  return movedCount;
}

export function deleteGuestBooks(userBookIds: string[]): number {
  const data = readGuestData();
  const targetIdSet = new Set(userBookIds);
  const nextBooks = data.books.filter((book) => !targetIdSet.has(book.id));
  const deletedCount = data.books.length - nextBooks.length;
  const nextFolders = reconcileFolderCovers(data.folders, nextBooks);

  writeGuestData({
    ...data,
    books: nextBooks,
    folders: nextFolders,
  });

  return deletedCount;
}

export function deleteGuestFolder(params: {
  folderId: string;
  deleteBooks: boolean;
}): void {
  const data = readGuestData();
  const nextFolders = data.folders.filter(
    (folder) => folder.id !== params.folderId,
  );

  const nextBooks = params.deleteBooks
    ? data.books.filter((book) => book.folder_id !== params.folderId)
    : data.books.map((book) =>
        book.folder_id === params.folderId
          ? { ...book, folder_id: null }
          : book,
      );

  writeGuestData({
    ...data,
    books: nextBooks,
    folders: nextFolders,
  });
}

export function renameGuestFolder(params: {
  folderId: string;
  name: string;
}): void {
  const trimmedName = params.name.trim();
  if (!trimmedName) {
    throw new Error("폴더 이름을 입력해주세요.");
  }

  const data = readGuestData();
  const now = new Date().toISOString();
  const nextFolders = data.folders.map((folder) =>
    folder.id === params.folderId
      ? { ...folder, name: trimmedName, updated_at: now }
      : folder,
  );

  writeGuestData({
    ...data,
    folders: nextFolders,
  });
}
