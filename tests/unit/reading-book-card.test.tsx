// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import ReadingBookCard from "@/features/home/components/ReadingBookCard";
import type { UserBookWithInfo } from "@/shared/types/db";

function makeReadingItem(startDate: string | null): UserBookWithInfo {
  return {
    id: "ub-1",
    user_id: "user-1",
    book_id: "book-1",
    folder_id: null,
    status: "reading",
    start_date: startDate,
    end_date: null,
    current_page: 120,
    rating: null,
    notes_md: null,
    created_at: "2026-12-15T00:00:00.000Z",
    page_count_override: null,
    book: {
      id: "book-1",
      isbn: "9788937460777",
      title: "테스트 도서",
      author: "테스트 작가",
      thumbnail: null,
      publisher: "테스트 출판사",
      page_count: 300,
      created_at: "2026-12-15T00:00:00.000Z",
    },
  };
}

const BASE_PROPS = {
  onOpenBook: vi.fn(),
  showQuickActions: false,
  isUpdatingStatus: false,
  pendingUserBookId: undefined,
  onComplete: vi.fn(),
  onQuit: vi.fn(),
};

describe("ReadingBookCard 상단 탑승 스트립", () => {
  it("시작 날짜가 있으면 계절 영문명 대신 심볼 아이콘과 YY.MM.DD 형식 시작일을 표시한다", () => {
    const { container } = render(
      <ReadingBookCard item={makeReadingItem("2026-12-15")} {...BASE_PROPS} />,
    );

    expect(screen.getByText("BOARDING")).toBeInTheDocument();
    expect(screen.getByText("26.12.15")).toBeInTheDocument();
    expect(screen.queryByText("WINTER")).not.toBeInTheDocument();

    const metaBadge = screen.getByTitle("겨울 · 26.12.15 시작");
    expect(metaBadge).toBeInTheDocument();
    expect(metaBadge.querySelector("svg")).not.toBeNull();
    expect(container.textContent).not.toContain("SPRING");
  });

  it("봄 시작일이면 봄 타이틀과 축약 날짜를 표시한다", () => {
    render(
      <ReadingBookCard item={makeReadingItem("2026-04-03")} {...BASE_PROPS} />,
    );

    expect(screen.getByText("26.04.03")).toBeInTheDocument();
    expect(screen.getByTitle("봄 · 26.04.03 시작")).toBeInTheDocument();
  });

  it("시작 날짜가 없으면 날짜 텍스트 없이 계절 심볼 아이콘만 표시한다", () => {
    render(<ReadingBookCard item={makeReadingItem(null)} {...BASE_PROPS} />);

    expect(screen.getByText("BOARDING")).toBeInTheDocument();
    expect(screen.queryByText(/^\d{2}\.\d{2}\.\d{2}$/)).toBeNull();
    const stripRight = screen.getByText("BOARDING").nextElementSibling;
    expect(stripRight?.querySelector("svg")).not.toBeNull();
  });

  it("총 페이지가 비어 있고 읽은 페이지가 있으면 경량 진행 문구만 표시한다", () => {
    const baseItem = makeReadingItem("2026-12-15");
    const itemWithoutTotal: UserBookWithInfo = {
      ...baseItem,
      page_count_override: null,
      book: {
        ...baseItem.book,
        page_count: null,
      },
    };

    render(<ReadingBookCard item={itemWithoutTotal} {...BASE_PROPS} />);

    expect(screen.getByText("120p 읽음")).toBeInTheDocument();
    expect(screen.getByText("총 페이지 미입력")).toBeInTheDocument();
    expect(
      screen.queryByRole("progressbar", { name: /독서 진행도/ }),
    ).toBeNull();
  });
});
