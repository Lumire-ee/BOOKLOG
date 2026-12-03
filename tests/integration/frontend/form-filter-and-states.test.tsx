// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import BookDetailForm from "@/features/books/detail/components/BookDetailForm";
import NearbyLibraryPanel from "@/features/books/search/components/NearbyLibraryPanel";
import type { SearchBook } from "@/features/books/search/lib/types";
import HomeLibrarySection from "@/features/home/components/HomeLibrarySection";
import type { UserBookWithInfo } from "@/shared/types/db";
import { server } from "../../mocks/server";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function createUserBook(
  id: string,
  title: string,
  author: string,
  status: UserBookWithInfo["status"],
): UserBookWithInfo {
  return {
    id,
    user_id: "user-1",
    book_id: `book-${id}`,
    status,
    rating: status === "completed" ? 5 : null,
    current_page: status === "completed" ? 320 : 0,
    page_count_override: null,
    start_date: "2026-11-01",
    end_date: status === "completed" ? "2026-11-10" : null,
    notes_md: null,
    folder_id: null,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    book: {
      id: `book-${id}`,
      title,
      author,
      publisher: "민음사",
      isbn: "9788937460777",
      thumbnail: null,
      page_count: 320,
      description: null,
      kdc_code: "813",
      genre: "문학",
    },
  };
}

const SAMPLE_SEARCH_BOOK: SearchBook = {
  title: "1984",
  author: "조지 오웰",
  publisher: "민음사",
  isbn: "9788937460777",
  image: "https://example.com/1984.jpg",
  source: "kakao",
  sourceRank: 1,
};

beforeAll(() => {
  server.listen({ onUnhandledRequest: "bypass" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("MSW 통합 테스트 — 폼 유효성 · 로딩/에러 UI · 검색 필터 분기", () => {
  it("API 로딩 중 로딩 안내 UI를 표시하고 응답 완료 후 도서관 목록으로 전환된다", async () => {
    server.use(
      http.get("*/api/libraries/nearby", async () => {
        await delay(180);
        return HttpResponse.json({
          mode: "live",
          isbn: "9788937460777",
          regionLabel: "서울특별시 강남구",
          libraries: [
            {
              libCode: "111001",
              libName: "강남구립도서관",
              address: "서울특별시 강남구 테스트로 1",
              tel: "02-1234-5678",
              homepage: "https://example.com/lib1",
              closed: "매주 월요일",
              operatingTime: "09:00~22:00",
              latitude: 37.5,
              longitude: 127.03,
              distanceKm: 0.8,
              hasBook: true,
              loanAvailable: true,
              callNumber: "813.7-ㄱ12",
              shelfName: "종합자료실",
            },
          ],
        });
      }),
    );

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <NearbyLibraryPanel
          book={SAMPLE_SEARCH_BOOK}
          enabled
          coords={{ lat: 37.5, lng: 127.03 }}
          geoStatus="granted"
          geoError={null}
        />
      </Wrapper>,
    );

    expect(
      screen.getByText("근처 도서관 소장 정보를 조회 중입니다..."),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("강남구립도서관")).toBeInTheDocument();
    });
  });

  it("BookDetailForm: 읽은 페이지가 총 페이지를 초과하면 유효성 에러를 표시하고 정상 값 입력 시 해제한다", async () => {
    const user = userEvent.setup();
    const Wrapper = createWrapper();
    const book = createUserBook("ub-1", "1984", "조지 오웰", "reading");

    render(
      <Wrapper>
        <BookDetailForm userBookId="ub-1" data={book} />
      </Wrapper>,
    );

    const currentPageInput = screen.getByLabelText("읽은 페이지");
    await user.clear(currentPageInput);
    await user.type(currentPageInput, "500");

    expect(
      screen.getByText("총 페이지는 읽은 페이지보다 크거나 같아야 합니다."),
    ).toBeInTheDocument();

    await user.clear(currentPageInput);
    await user.type(currentPageInput, "200");

    expect(
      screen.queryByText("총 페이지는 읽은 페이지보다 크거나 같아야 합니다."),
    ).not.toBeInTheDocument();
  });

  it("HomeLibrarySection: 상태 필터·키워드 검색 분기와 결과 0건 시 StateFallback 및 필터 초기화 복구가 동작한다", async () => {
    const user = userEvent.setup();
    const Wrapper = createWrapper();
    const items: UserBookWithInfo[] = [
      createUserBook("1", "1984", "조지 오웰", "completed"),
      createUserBook("2", "듄", "프랭크 허버트", "to_read"),
      createUserBook("3", "사피엔스", "유발 하라리", "quit"),
    ];

    render(
      <Wrapper>
        <HomeLibrarySection
          userId={null}
          loading={false}
          isError={false}
          items={items}
          emptyText="등록된 책이 없습니다."
          onOpenBook={vi.fn()}
        />
      </Wrapper>,
    );

    // 1. 초기 전체 3권 표시
    expect(screen.getByText("총 3권")).toBeInTheDocument();
    expect(screen.getByText("1984")).toBeInTheDocument();
    expect(screen.getByText("듄")).toBeInTheDocument();

    // 2. '완독' 상태 필터 분기
    await user.click(screen.getByRole("button", { name: /완독/ }));
    expect(screen.getByText("총 1권")).toBeInTheDocument();
    expect(screen.getByText("1984")).toBeInTheDocument();
    expect(screen.queryByText("듄")).not.toBeInTheDocument();

    // 3. 검색어 불일치 → 0건 StateFallback + 필터 초기화 복구
    const searchInput = screen.getByPlaceholderText("서재 내 제목·저자 검색");
    await user.type(searchInput, "존재하지않는책제목");
    expect(screen.getByText("총 0권")).toBeInTheDocument();
    expect(
      screen.getByText("선택한 조건에 맞는 책이 없습니다."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "필터 초기화" }));
    expect(screen.getByText("총 3권")).toBeInTheDocument();
    expect(screen.getByText("듄")).toBeInTheDocument();
  });
});
