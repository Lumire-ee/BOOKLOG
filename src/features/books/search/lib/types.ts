export type BookSource = "kakao" | "google";

export interface SearchBook {
  title: string;
  author: string;
  image: string;
  publisher: string;
  description?: string;
  isbn?: string;
  altIsbns?: string[];
  source: BookSource;
  sourceRank?: number;
  pageCount?: number;
  kdcCode?: string;
  genre?: string;
}

export interface SearchOptions {
  includeVariants?: boolean;
}
