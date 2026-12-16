// @vitest-environment jsdom
import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "../../apps/web/node_modules/react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { toHighResThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import SeasonalRecapSection from "@/features/stats/components/SeasonalRecapSection";
import StatsDashboard from "@/features/stats/components/StatsDashboard";
import type { ReadingStats } from "@/features/stats/lib/types";
import type { UserBookWithInfo } from "@/shared/types/db";

const mockOpenBook = vi.fn();
const mockUseBookDetail = vi.fn();

vi.mock("@/features/books/detail/hooks/useBookDetailNavigation", () => ({
  useBookDetailNavigation: () => ({
    isOpen: false,
    selectedUserBookId: null,
    openBook: mockOpenBook,
    closeBook: vi.fn(),
  }),
}));

vi.mock("@/hooks/useBookDetail", () => ({
  useBookDetail: (id: string | null) => mockUseBookDetail(id),
}));

function makeBook(
  id: string,
  title: string,
  endDate: string,
  overrides: Partial<UserBookWithInfo> = {},
): UserBookWithInfo {
  return {
    id,
    user_id: "u1",
    book_id: `book-${id}`,
    status: "completed",
    current_page: 300,
    rating: 5,
    start_date: endDate,
    end_date: endDate,
    notes_md: null,
    created_at: `${endDate}T00:00:00Z`,
    updated_at: `${endDate}T00:00:00Z`,
    book: {
      id: `book-${id}`,
      isbn: `97889000000${id.replace(/\D/g, "").padStart(2, "0")}`,
      title,
      author: "작가",
      publisher: "출판사",
      thumbnail: null,
      page_count: 300,
      description: "<p>책 <b>소개</b>입니다.</p>",
      kdc_code: "813",
      created_at: "2024-01-01T00:00:00Z",
    },
    ...overrides,
  };
}

const EMPTY_STATS: ReadingStats = {
  summary: {
    totalCompleted: 0,
    totalReading: 0,
    totalToRead: 0,
    totalPages: 0,
    averageRating: null,
  },
  ratingDistribution: [],
  monthlyCompleted: [],
};

describe("SeasonalRecap UI", () => {
  beforeEach(() => {
    mockOpenBook.mockReset();
    mockUseBookDetail.mockReturnValue({
      data: null,
      loading: false,
      isNotesLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
  });

  it("0권 / 1~2권 / 3권+ 적응형 레이아웃을 전환하고 상세 시트에서 메모 남기기를 호출한다", async () => {
    const user = userEvent.setup();
    const books: UserBookWithInfo[] = [
      makeBook("w1", "겨울의 기록", "2026-01-10"),
      makeBook("s1", "여름의 빌라", "2026-07-10"),
      makeBook("s2", "물고기는 존재하지 않는다", "2026-08-15"),
      makeBook("a1", "소년이 온다", "2026-09-10", {
        notes_md: "오래 남는 문장",
      }),
      makeBook("a2", "사피엔스", "2026-10-03"),
      makeBook("a3", "아주 작은 습관의 힘", "2026-10-20"),
    ];

    render(
      <MemoryRouter>
        <SeasonalRecapSection userBooks={books} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: /가을/ }));

    expect(
      screen.getByRole("region", {
        name: "계절 완독 3D 책장 (좌우 방향키로 이동 가능)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
      "소년이 온다",
    );

    await user.click(screen.getByRole("button", { name: "다음 책" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "사피엔스",
      );
    });

    await user.click(screen.getByRole("button", { name: "이 책의 기록 보기" }));
    expect(await screen.findByText("2026 가을 리캡")).toBeInTheDocument();
    expect(screen.getByText("책 소개 입니다.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /메모 남기기/ }));
    expect(mockOpenBook).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /여름/ }));
    expect(
      screen.getByRole("region", {
        name: "계절 완독 3D 책장 (좌우 방향키로 이동 가능)",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "여름의 빌라 선택" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "물고기는 존재하지 않는다 선택" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다음 책" }));
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "물고기는 존재하지 않는다 선택" }),
      ).toHaveAttribute("aria-current", "true");
    });

    await user.click(screen.getByRole("button", { name: /봄/ }));
    expect(screen.getByText(/잠시 숨을 고른 계절이에요/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "이전 계절" }));
    expect(
      screen.getByRole("region", {
        name: "계절 완독 3D 책장 (좌우 방향키로 이동 가능)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전 책" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "다음 책" })).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "겨울의 기록 선택" }),
    ).not.toBeInTheDocument();
  });

  it("StatsDashboard에서 계절 리캡 탭이 게스트에게도 잠금 없이 렌더링된다", async () => {
    const books = [makeBook("a1", "소년이 온다", "2026-09-10")];

    render(
      <MemoryRouter initialEntries={["/stats?tab=recap&season=2026-autumn"]}>
        <StatsDashboard
          stats={EMPTY_STATS}
          userBooks={books}
          hasBooks
          loading={false}
          isError={false}
          onRetry={vi.fn()}
          isGuest
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole("tab", { name: "독서 여권" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "계절 리캡" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: "상세 통계" })).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole("region", { name: "계절 독서 리캡" }),
      ).toBeInTheDocument();
    });
    expect(
      screen.queryByLabelText("상세 독서 분석 잠금 안내"),
    ).not.toBeInTheDocument();
  });

  it("3D 책장 영역에서 키보드 방향키·Home·End·Enter로 책을 탐색하고 상세 시트를 열 수 있다", async () => {
    const user = userEvent.setup();
    const books: UserBookWithInfo[] = [
      makeBook("a1", "데미안", "2026-09-10"),
      makeBook("a2", "사피엔스", "2026-10-03", { notes_md: "깊은 통찰" }),
      makeBook("a3", "코스모스", "2026-10-20"),
    ];

    function ControlledRecap() {
      const [seasonKey, setSeasonKey] = useState<"2026-autumn" | string>(
        "2026-autumn",
      );
      return (
        <SeasonalRecapSection
          userBooks={books}
          selectedSeasonKey={seasonKey as "2026-autumn"}
          onSelectSeasonKey={(nextKey) => setSeasonKey(nextKey)}
        />
      );
    }

    render(
      <MemoryRouter>
        <ControlledRecap />
      </MemoryRouter>,
    );

    const region = screen.getByRole("region", {
      name: "계절 완독 3D 책장 (좌우 방향키로 이동 가능)",
    });

    // 3D 무대 내부 책 버튼은 Tab 포커스 트랩 방지를 위해 tabIndex=-1
    const stageBookButton = screen.getByRole("button", {
      name: /데미안.*페이지/,
    });
    expect(stageBookButton).toHaveAttribute("tabindex", "-1");

    region.focus();
    await user.keyboard("{Home}");
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "데미안",
      );
    });

    await user.keyboard("{End}");
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "코스모스",
      );
    });

    await user.keyboard("{Enter}");
    expect(await screen.findByText("2026 가을 리캡")).toBeInTheDocument();
  });

  it("활성 책 표지를 직접 클릭하면 풀스크린 2단 상세 모달과 메모 전용 스크롤 영역이 열린다", async () => {
    const user = userEvent.setup();
    const longNotes = Array.from(
      { length: 24 },
      (_, idx) =>
        `${idx + 1}번째 독서 메모 문장입니다. 오래 기억하고 싶은 장면.`,
    ).join("\n");

    const books: UserBookWithInfo[] = [
      makeBook("a1", "데미안", "2026-09-10"),
      makeBook("a2", "사피엔스", "2026-10-03", {
        notes_md: longNotes,
        book: {
          id: "book-a2",
          isbn: "9788934972464",
          title: "사피엔스",
          author: "유발 하라리",
          publisher: "김영사",
          thumbnail:
            "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F1",
          page_count: 636,
          description: "인류사",
          kdc_code: "909",
          created_at: "2024-01-01T00:00:00Z",
        },
      }),
      makeBook("a3", "코스모스", "2026-10-20"),
    ];

    function ControlledRecap() {
      const [seasonKey, setSeasonKey] = useState<"2026-autumn" | string>(
        "2026-autumn",
      );
      return (
        <SeasonalRecapSection
          userBooks={books}
          selectedSeasonKey={seasonKey as "2026-autumn"}
          onSelectSeasonKey={(nextKey) => setSeasonKey(nextKey)}
        />
      );
    }

    render(
      <MemoryRouter>
        <ControlledRecap />
      </MemoryRouter>,
    );

    // 첫 번째 책("데미안")에서 다음 책("사피엔스")으로 이동한 뒤 표지를 직접 클릭
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
      "데미안",
    );
    await user.click(screen.getByRole("button", { name: "다음 책" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
        "사피엔스",
      );
    });

    const activeBookButton = screen.getByRole("button", {
      name: /사피엔스.*페이지/,
    });
    await user.click(activeBookButton);

    const modal = await screen.findByTestId("seasonal-recap-modal");
    expect(modal).toBeInTheDocument();
    expect(modal.className).toContain("h-dvh");
    expect(modal.className).toContain("w-screen");
    expect(modal.className).toContain("overflow-hidden");

    const notesRegion = screen.getByRole("region", { name: "남긴 독서 메모" });
    expect(notesRegion).toHaveAttribute("tabindex", "0");
    expect(notesRegion).toHaveTextContent("1번째 독서 메모 문장입니다.");
    expect(notesRegion).toHaveTextContent("24번째 독서 메모 문장입니다.");
    expect(
      screen.queryByText("아래로 스크롤하여 더 읽기"),
    ).not.toBeInTheDocument();

    // 우측 상단 닫기 버튼 동작
    await user.click(screen.getByRole("button", { name: "닫기" }));
    await waitFor(() => {
      expect(
        screen.queryByTestId("seasonal-recap-modal"),
      ).not.toBeInTheDocument();
    });
  });

  it("toHighResThumbnailSrc가 Kakao·Google·Naver 저해상도 표지 URL을 고해상도로 업그레이드한다", () => {
    expect(
      toHighResThumbnailSrc(
        "http://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F123",
      ),
    ).toBe(
      "https://search1.kakaocdn.net/thumb/R480x720.q90/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F123",
    );

    const googleUpgraded = new URL(
      toHighResThumbnailSrc(
        "http://books.google.com/books/content?id=xyz&printsec=frontcover&img=1&zoom=1&edge=curl",
      ),
    );
    expect(googleUpgraded.protocol).toBe("https:");
    expect(googleUpgraded.searchParams.get("zoom")).toBe("2");
    expect(googleUpgraded.searchParams.has("edge")).toBe(false);

    const naverUpgraded = new URL(
      toHighResThumbnailSrc(
        "https://bookthumb-phinf.pstatic.net/cover/123/456/123456.jpg?type=m1&udate=20240101",
      ),
    );
    expect(naverUpgraded.searchParams.has("type")).toBe(false);
    expect(naverUpgraded.searchParams.get("udate")).toBe("20240101");

    expect(toHighResThumbnailSrc(null)).toBe("");
    expect(toHighResThumbnailSrc("")).toBe("");
  });

  it("컬러 도트 없이 날짜 범위 Popover로 등록된 책 범위 내 계절을 선택하고 경계 버튼이 비활성화된다", async () => {
    const user = userEvent.setup();
    const books: UserBookWithInfo[] = [
      makeBook("s1", "여름의 빌라", "2026-07-10"),
      makeBook("a1", "소년이 온다", "2026-09-10"),
    ];

    function ControlledRecap() {
      const [seasonKey, setSeasonKey] = useState<"2026-autumn" | string>(
        "2026-autumn",
      );
      return (
        <SeasonalRecapSection
          userBooks={books}
          selectedSeasonKey={seasonKey as "2026-autumn"}
          onSelectSeasonKey={(nextKey) => setSeasonKey(nextKey)}
        />
      );
    }

    render(
      <MemoryRouter>
        <ControlledRecap />
      </MemoryRouter>,
    );

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "2026 가을",
    });
    expect(heading.parentElement?.querySelector(".rounded-full")).toBeNull();

    // 등록된 책 범위는 2026 여름 ~ 2026 가을이므로 다음 계절 버튼 비활성화, 봄/겨울 칩 비활성화
    expect(screen.getByRole("button", { name: "이전 계절" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "다음 계절" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /봄/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /겨울/ })).toBeDisabled();

    // 날짜 범위 Popover 열기
    const pickerTrigger = screen.getByRole("button", {
      name: "계절 기간 선택",
    });
    expect(pickerTrigger).toHaveTextContent("2026.09 ~ 2026.11");
    await user.click(pickerTrigger);

    // 범위 내 계절만 노출 (2026 가을, 2026 여름)
    expect(
      screen.getByRole("button", {
        name: /2026 여름.*2026\.06 ~ 2026\.08.*1권/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /2026 봄/ }),
    ).not.toBeInTheDocument();

    // Popover 항목 클릭 시 계절 전환 및 Popover 닫힘
    await user.click(
      screen.getByRole("button", {
        name: /2026 여름.*2026\.06 ~ 2026\.08.*1권/,
      }),
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "2026 여름" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이전 계절" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "다음 계절" })).toBeEnabled();
  });
});
