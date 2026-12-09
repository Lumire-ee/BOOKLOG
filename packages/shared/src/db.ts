export interface Book {
  id: string;
  isbn: string | null;
  title: string;
  author: string;
  thumbnail: string | null;
  publisher: string | null;
  page_count: number | null;
  created_at: string;
  description?: string | null;
  kdc_code?: string | null;
  genre?: string | null;
}

export type BookStatus = "to_read" | "reading" | "completed" | "quit";

export interface UserBook {
  id: string;
  user_id: string;
  book_id: string;
  folder_id: string | null;
  status: BookStatus;
  start_date: string | null;
  end_date: string | null;
  current_page: number | null;
  rating: number | null;
  notes_md: string | null;
  created_at: string;
  page_count_override: number | null;
}

export interface LibraryFolder {
  id: string;
  user_id: string;
  name: string;
  cover_user_book_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReadingStat {
  id: string;
  user_id: string;
  book_id: string;
  date: string;
  pages_read: number;
  created_at: string;
}

export interface Profile {
  user_id: string;
  nickname: string | null;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  user_book_id: string;
  type: string;
  content: string;
  created_at: string;
}

export interface UserBookWithInfo extends UserBook {
  book: Book;
}

export interface SearchBook {
  title: string;
  author: string;
  image: string;
  description?: string;
  publisher?: string;
  isbn?: string;
  pageCount?: number;
  kdcCode?: string;
  genre?: string;
  source: "kakao" | "google";
}

export interface UpdateUserBookPatch {
  status?: BookStatus;
  start_date?: string | null;
  end_date?: string | null;
  current_page?: number | null;
  page_count_override?: number | null;
  rating?: number | null;
  notes_md?: string | null;
}

export const BOOK_STATUS_LABEL: Record<BookStatus, string> = {
  to_read: "읽을 예정",
  reading: "읽는 중",
  completed: "완독",
  quit: "중단",
};

export const GUEST_BOOK_LIMIT = 3;
