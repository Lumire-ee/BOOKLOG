// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useBookDetailForm } from "@/features/books/detail/hooks/useBookDetailForm";
import type { UserBookWithInfo } from "@/shared/types/db";

function createUserBook(
  overrides: Partial<UserBookWithInfo> = {},
): UserBookWithInfo {
  return {
    id: "ub-1",
    user_id: "user-1",
    book_id: "book-1",
    status: "reading",
    rating: null,
    current_page: 120,
    page_count_override: null,
    start_date: "2026-11-01",
    end_date: null,
    notes_md: null,
    folder_id: null,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    book: {
      id: "book-1",
      title: "테스트 도서",
      author: "홍길동",
      publisher: "테스트출판사",
      isbn: "9788937460777",
      thumbnail: null,
      page_count: 320,
      description: null,
      kdc_code: "813",
      genre: "문학",
    },
    ...overrides,
  };
}

describe("useBookDetailForm 훅 인터랙션", () => {
  it("종료일을 입력하면 상태가 완독으로 전환되고 읽은 페이지 텍스트와 diff 패치가 동기화된다", () => {
    const data = createUserBook();
    const { result } = renderHook(() => useBookDetailForm({ data }));

    act(() => {
      result.current.onEndDateChange("2026-11-25");
    });

    expect(result.current.form.status).toBe("completed");
    expect(result.current.form.end_date).toBe("2026-11-25");
    expect(result.current.form.current_page).toBe(320);
    expect(result.current.currentPageText).toBe("320");
    expect(result.current.patch).toEqual({
      status: "completed",
      end_date: "2026-11-25",
      current_page: 320,
    });
    expect(result.current.isDirty).toBe(true);
  });

  it("읽은 페이지가 총 페이지를 초과하면 검증 에러를 표시하고 폼 상태를 오염시키지 않는다", () => {
    const data = createUserBook();
    const { result } = renderHook(() => useBookDetailForm({ data }));

    act(() => {
      result.current.onCurrentPageTextChange("400");
    });

    expect(result.current.pageCountError).toBe(
      "총 페이지는 읽은 페이지보다 크거나 같아야 합니다.",
    );
    expect(result.current.form.current_page).toBe(120);
  });

  it("restoreStatusSnapshot 호출 시 상태·날짜·읽은 페이지 텍스트가 스냅샷으로 복원된다", () => {
    const data = createUserBook();
    const { result } = renderHook(() => useBookDetailForm({ data }));

    act(() => {
      result.current.onStatusChange("completed");
    });
    expect(result.current.form.status).toBe("completed");
    expect(result.current.currentPageText).toBe("320");

    act(() => {
      result.current.restoreStatusSnapshot({
        status: "reading",
        start_date: "2026-11-01",
        end_date: null,
        current_page: 120,
      });
    });

    expect(result.current.form.status).toBe("reading");
    expect(result.current.form.end_date).toBeNull();
    expect(result.current.currentPageText).toBe("120");
    expect(result.current.isDirty).toBe(false);
  });
});
