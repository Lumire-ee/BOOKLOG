// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import LibraryFilterBar from "@/features/home/components/LibraryFilterBar";
import type { LibraryFilterState } from "@/features/home/lib/libraryFilter";

const BASE_FILTER: LibraryFilterState = {
  status: "all",
  period: "all",
  sort: "newest",
  keyword: "",
};

const BASE_COUNTS = {
  all: 12,
  to_read: 5,
  completed: 6,
  quit: 1,
};

describe("LibraryFilterBar 컴포넌트", () => {
  it("상태 칩 클릭 시 해당 필터로 콜백을 호출하고 총 권수를 표시하며 초기화 버튼은 노출하지 않는다", async () => {
    const user = userEvent.setup();
    const onStatusChange = vi.fn();

    render(
      <LibraryFilterBar
        filter={BASE_FILTER}
        statusCounts={BASE_COUNTS}
        filteredCount={12}
        onStatusChange={onStatusChange}
        onPeriodChange={vi.fn()}
        onSortChange={vi.fn()}
        onKeywordChange={vi.fn()}
      />,
    );

    expect(screen.getByText("총 12권")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /초기화/ }),
    ).not.toBeInTheDocument();

    const completedChip = screen.getByRole("button", { name: /완독/ });
    expect(completedChip).toHaveAttribute("aria-pressed", "false");

    await user.click(completedChip);
    expect(onStatusChange).toHaveBeenCalledWith("completed");
  });

  it("빠른 검색어 입력 및 지우기 버튼 클릭 시 onKeywordChange를 호출한다", async () => {
    const user = userEvent.setup();
    const onKeywordChange = vi.fn();

    const { rerender } = render(
      <LibraryFilterBar
        filter={BASE_FILTER}
        statusCounts={BASE_COUNTS}
        filteredCount={12}
        onStatusChange={vi.fn()}
        onPeriodChange={vi.fn()}
        onSortChange={vi.fn()}
        onKeywordChange={onKeywordChange}
      />,
    );

    const searchInput = screen.getByPlaceholderText("서재 내 제목·저자 검색");
    await user.type(searchInput, "듄");
    expect(onKeywordChange).toHaveBeenCalledWith("듄");

    rerender(
      <LibraryFilterBar
        filter={{ ...BASE_FILTER, keyword: "듄" }}
        statusCounts={BASE_COUNTS}
        filteredCount={2}
        onStatusChange={vi.fn()}
        onPeriodChange={vi.fn()}
        onSortChange={vi.fn()}
        onKeywordChange={onKeywordChange}
      />,
    );

    const clearButton = screen.getByRole("button", {
      name: "서재 검색어 지우기",
    });
    await user.click(clearButton);
    expect(onKeywordChange).toHaveBeenLastCalledWith("");
  });
});
