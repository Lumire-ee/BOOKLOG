import AsyncStorage from "@react-native-async-storage/async-storage";
import type {
  LibraryFolder,
  SearchBook,
  UpdateUserBookPatch,
  UserBookWithInfo,
} from "@/src/types/db";

export const GUEST_STORAGE_KEY = "booklog:guest-data:v1";
export const GUEST_USER_ID = "__guest__";
export const GUEST_BOOK_LIMIT = 3;

const GUEST_BOOK_ID_PREFIX = "guest-ub-";
const GUEST_FOLDER_ID_PREFIX = "guest-folder-";

export interface GuestStorageData {
  version: 1;
  books: UserBookWithInfo[];
  folders: LibraryFolder[];
}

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

export async function readGuestData(): Promise<GuestStorageData> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return EMPTY_GUEST_DATA;
    const parsed = JSON.parse(raw) as Partial<GuestStorageData> | null;
    if (!parsed || typeof parsed !== "object") return EMPTY_GUEST_DATA;
    return {
      version: 1,
      books: Array.isArray(parsed.books) ? parsed.books : [],
      folders: Array.isArray(parsed.folders) ? parsed.folders : [],
    };
  } catch {
    return EMPTY_GUEST_DATA;
  }
}

export async function writeGuestData(data: GuestStorageData): Promise<void> {
  try {
    await AsyncStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export async function clearGuestData(): Promise<void> {
  try {
    await AsyncStorage.removeItem(GUEST_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function hasGuestData(): Promise<boolean> {
  const data = await readGuestData();
  return data.books.length > 0 || data.folders.length > 0;
}

export async function getGuestBooks(): Promise<UserBookWithInfo[]> {
  const { books } = await readGuestData();
  return [...books].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getGuestFolders(): Promise<LibraryFolder[]> {
  const { folders } = await readGuestData();
  return [...folders].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getGuestBookDetail(
  userBookId: string,
): Promise<UserBookWithInfo | null> {
  const { books } = await readGuestData();
  return books.find((b) => b.id === userBookId) ?? null;
}

export async function addGuestBook(
  incoming: SearchBook,
): Promise<{ userBookId: string; isNew: boolean }> {
  const data = await readGuestData();
  const existing = data.books.find((item) => isSameBook(item, incoming));
  if (existing) {
    return { userBookId: existing.id, isNew: false };
  }

  if (data.books.length >= GUEST_BOOK_LIMIT) {
    throw new GuestBookLimitError(GUEST_BOOK_LIMIT);
  }

  const now = new Date().toISOString();
  const userBookId = createGuestId(GUEST_BOOK_ID_PREFIX);
  const bookId = createGuestId("guest-book-");

  const nextBook: UserBookWithInfo = {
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
      isbn: incoming.isbn ?? null,
      title: incoming.title,
      author: incoming.author,
      thumbnail: incoming.image || null,
      publisher: incoming.publisher ?? null,
      page_count: incoming.pageCount ?? null,
      created_at: now,
      description: incoming.description ?? null,
      kdc_code: incoming.kdcCode ?? null,
      genre: incoming.genre ?? null,
    },
  };

  await writeGuestData({
    ...data,
    books: [nextBook, ...data.books],
  });

  return { userBookId, isNew: true };
}

export async function updateGuestBook(
  userBookId: string,
  patch: UpdateUserBookPatch,
): Promise<UserBookWithInfo> {
  const data = await readGuestData();
  const idx = data.books.findIndex((b) => b.id === userBookId);
  if (idx === -1) {
    throw new Error("도서 정보를 찾을 수 없습니다.");
  }

  const updated: UserBookWithInfo = {
    ...data.books[idx],
    ...patch,
  };
  const nextBooks = [...data.books];
  nextBooks[idx] = updated;

  await writeGuestData({ ...data, books: nextBooks });
  return updated;
}

export async function deleteGuestBooks(userBookIds: string[]): Promise<number> {
  const data = await readGuestData();
  const idSet = new Set(userBookIds);
  const remaining = data.books.filter((b) => !idSet.has(b.id));
  const deletedCount = data.books.length - remaining.length;

  await writeGuestData({ ...data, books: remaining });
  return deletedCount;
}

export async function createGuestFolder(params: {
  name: string;
  userBookIds: string[];
  coverUserBookId: string;
}): Promise<string> {
  const data = await readGuestData();
  const now = new Date().toISOString();
  const folderId = createGuestId(GUEST_FOLDER_ID_PREFIX);
  const folder: LibraryFolder = {
    id: folderId,
    user_id: GUEST_USER_ID,
    name: params.name.trim(),
    cover_user_book_id: params.coverUserBookId || null,
    created_at: now,
    updated_at: now,
  };

  const targetIds = new Set(params.userBookIds);
  const nextBooks = data.books.map((book) =>
    targetIds.has(book.id) ? { ...book, folder_id: folderId } : book,
  );

  await writeGuestData({
    ...data,
    books: nextBooks,
    folders: [folder, ...data.folders],
  });

  return folderId;
}

export async function moveGuestBooks(params: {
  userBookIds: string[];
  targetFolderId: string | null;
}): Promise<number> {
  const data = await readGuestData();
  const targetIds = new Set(params.userBookIds);
  let moved = 0;

  const nextBooks = data.books.map((book) => {
    if (!targetIds.has(book.id)) return book;
    moved += 1;
    return { ...book, folder_id: params.targetFolderId };
  });

  await writeGuestData({ ...data, books: nextBooks });
  return moved;
}

export async function renameGuestFolder(params: {
  folderId: string;
  name: string;
}): Promise<void> {
  const data = await readGuestData();
  const now = new Date().toISOString();
  const nextFolders = data.folders.map((folder) =>
    folder.id === params.folderId
      ? { ...folder, name: params.name.trim(), updated_at: now }
      : folder,
  );
  await writeGuestData({ ...data, folders: nextFolders });
}

export async function deleteGuestFolder(params: {
  folderId: string;
  deleteBooks: boolean;
}): Promise<void> {
  const data = await readGuestData();
  const nextFolders = data.folders.filter((f) => f.id !== params.folderId);
  const nextBooks = params.deleteBooks
    ? data.books.filter((b) => b.folder_id !== params.folderId)
    : data.books.map((b) =>
        b.folder_id === params.folderId ? { ...b, folder_id: null } : b,
      );

  await writeGuestData({
    ...data,
    folders: nextFolders,
    books: nextBooks,
  });
}
