// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  clearUserBooksCache,
  readCachedUserBooks,
  writeCachedUserBooks,
} from "@/features/books/detail/lib/userBooksCache";
import type { UserBookWithInfo } from "@/shared/types/db";

function createSampleBook(id: string): UserBookWithInfo {
  return {
    id,
    user_id: "user-a",
    book_id: `book-${id}`,
    folder_id: null,
    status: "reading",
    start_date: "2026-01-01",
    end_date: null,
    current_page: 50,
    page_count_override: null,
    rating: 4,
    notes_md: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    book: {
      id: `book-${id}`,
      isbn: "9788937460777",
      title: `테스트 도서 ${id}`,
      author: "조지 오웰",
      publisher: "민음사",
      thumbnail: null,
      page_count: 300,
    },
  };
}

describe("userBooksCache (SWR 영속 캐시 및 계정 전환·로그아웃 격리)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("동일 유저로 저장한 도서 목록을 즉시 읽을 수 있다", () => {
    const items = [createSampleBook("ub-1")];
    writeCachedUserBooks("user-a", items);

    expect(readCachedUserBooks("user-a")).toEqual(items);
  });

  it("다른 계정으로 전환 시 이전 계정의 캐시를 즉시 제거한다", () => {
    writeCachedUserBooks("user-a", [createSampleBook("ub-a")]);
    expect(
      window.localStorage.getItem("booklog:userBooks:v1:user-a"),
    ).toBeTruthy();

    // user-b로 읽기 또는 쓰기 시 user-a 캐시 자동 삭제
    expect(readCachedUserBooks("user-b")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:userBooks:v1:user-a"),
    ).toBeNull();

    writeCachedUserBooks("user-b", [createSampleBook("ub-b")]);
    expect(readCachedUserBooks("user-b")).toHaveLength(1);
    expect(
      window.localStorage.getItem("booklog:userBooks:v1:user-a"),
    ).toBeNull();
  });

  it("로그아웃(clearUserBooksCache) 시 모든 유저 캐시를 즉시 삭제한다", () => {
    writeCachedUserBooks("user-a", [createSampleBook("ub-1")]);
    clearUserBooksCache();

    expect(readCachedUserBooks("user-a")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:userBooks:v1:user-a"),
    ).toBeNull();
  });

  it("손상된 JSON 캐시는 예외 없이 무시하고 삭제한다", () => {
    window.localStorage.setItem("booklog:userBooks:v1:user-a", "{broken-json");

    expect(readCachedUserBooks("user-a")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:userBooks:v1:user-a"),
    ).toBeNull();
  });
});
