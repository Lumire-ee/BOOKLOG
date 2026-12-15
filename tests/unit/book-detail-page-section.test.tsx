// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import BookDetailPageSection from "@/features/books/detail/components/BookDetailPageSection";

const BASE_PROPS = {
  currentPageText: "120",
  progressValue: 0,
  onCurrentPageTextChange: vi.fn(),
  onCurrentPageBlur: vi.fn(),
  onPageCountTextChange: vi.fn(),
  onPageCountBlur: vi.fn(),
};

describe("BookDetailPageSection 총 페이지 안내 문구", () => {
  it("총 페이지가 비어 있고 에러가 없으면 직접 입력 안내 문구를 표시한다", () => {
    render(
      <BookDetailPageSection
        {...BASE_PROPS}
        pageCountText=""
        pageCountError={null}
      />,
    );

    const hint = screen.getByText(
      "총 페이지 정보가 비어 있습니다. 직접 입력하면 진행률이 계산됩니다.",
    );
    expect(hint).toBeInTheDocument();
    expect(screen.getByLabelText("총 페이지")).toHaveAttribute(
      "aria-describedby",
      "page-count-hint",
    );
  });

  it("총 페이지 값이 있으면 안내 문구를 표시하지 않는다", () => {
    render(
      <BookDetailPageSection
        {...BASE_PROPS}
        pageCountText="320"
        pageCountError={null}
      />,
    );

    expect(
      screen.queryByText(
        "총 페이지 정보가 비어 있습니다. 직접 입력하면 진행률이 계산됩니다.",
      ),
    ).toBeNull();
  });

  it("유효성 에러가 있으면 안내 문구 대신 에러 메시지를 표시한다", () => {
    render(
      <BookDetailPageSection
        {...BASE_PROPS}
        pageCountText=""
        pageCountError="총 페이지는 읽은 페이지보다 크거나 같아야 합니다."
      />,
    );

    expect(
      screen.getByText("총 페이지는 읽은 페이지보다 크거나 같아야 합니다."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(
        "총 페이지 정보가 비어 있습니다. 직접 입력하면 진행률이 계산됩니다.",
      ),
    ).toBeNull();
  });
});
