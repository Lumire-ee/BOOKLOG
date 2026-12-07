// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { fetchPopularBooks } from "@/features/discover/api/discoverApi";
import NearbyLibraryPanel from "@/features/books/search/components/NearbyLibraryPanel";
import type { SearchBook } from "@/features/books/search/lib/types";
import { server } from "../../mocks/server";

const SAMPLE_BOOK: SearchBook = {
  title: "1984",
  author: "조지 오웰",
  publisher: "민음사",
  isbn: "9788937460777",
  image: "https://example.com/1984.jpg",
  source: "kakao",
  sourceRank: 1,
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("MSW 기반 프론트엔드 통합 테스트", () => {
  it("NearbyLibraryPanel: /api/libraries/nearby 200 응답 시 소장 도서관 목록과 대출 상태를 렌더링한다", async () => {
    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <NearbyLibraryPanel
          book={SAMPLE_BOOK}
          enabled
          coords={{ lat: 37.5, lng: 127.03 }}
          geoStatus="granted"
          geoError={null}
        />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByText("강남구립도서관")).toBeInTheDocument();
    });
    expect(screen.getByText("역삼도서관")).toBeInTheDocument();
    expect(screen.getByText("서울특별시 강남구")).toBeInTheDocument();
    expect(screen.getByText("대출 가능")).toBeInTheDocument();
    expect(screen.getByText("대출 중")).toBeInTheDocument();
  });

  it("NearbyLibraryPanel: 소장 도서관이 없으면 빈 상태 StateFallback 안내를 표시한다", async () => {
    server.use(
      http.get("*/api/libraries/nearby", () =>
        HttpResponse.json({
          mode: "live",
          isbn: "9788937460777",
          regionLabel: "서울특별시 강남구",
          libraries: [],
        }),
      ),
    );

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <NearbyLibraryPanel
          book={SAMPLE_BOOK}
          enabled
          coords={{ lat: 37.5, lng: 127.03 }}
          geoStatus="granted"
          geoError={null}
        />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/근처 도서관에서 소장 정보를 찾지 못했습니다/),
      ).toBeInTheDocument();
    });
  });

  it("NearbyLibraryPanel: 502 에러 응답 시 alert 역할의 에러 StateFallback을 표시한다", async () => {
    server.use(
      http.get("*/api/libraries/nearby", () =>
        HttpResponse.json(
          { error: "도서관 API 인증키가 활성화되지 않았습니다." },
          { status: 502 },
        ),
      ),
    );

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <NearbyLibraryPanel
          book={SAMPLE_BOOK}
          enabled
          coords={{ lat: 37.5, lng: 127.03 }}
          geoStatus="granted"
          geoError={null}
        />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "도서관 API 인증키가 활성화되지 않았습니다.",
      );
    });
  });

  it("NearbyLibraryPanel(manual): 버튼 클릭 전에는 API를 호출하지 않고, 클릭 시 limit=3으로 조회해 결과를 표시한다", async () => {
    let requestCount = 0;
    let capturedLimit: string | null = null;

    server.use(
      http.get("*/api/libraries/nearby", ({ request }) => {
        requestCount += 1;
        capturedLimit = new URL(request.url).searchParams.get("limit");
        return HttpResponse.json({
          mode: "live",
          isbn13: "9788937460777",
          regionLabel: "서울특별시 강남구",
          asOf: "대출 가능 여부는 전일 기준입니다.",
          libraries: [
            {
              libCode: "111001",
              libName: "강남구립도서관",
              address: "서울특별시 강남구 테헤란로 1",
              latitude: 37.5,
              longitude: 127.03,
              tel: "02-000-0000",
              operatingTime: null,
              closed: "매주 월요일",
              distanceMeters: 420,
              hasBook: true,
              loanAvailable: true,
              shelfLocation: null,
              callNumber: null,
              homepage: null,
            },
          ],
        });
      }),
    );

    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <NearbyLibraryPanel
          book={SAMPLE_BOOK}
          enabled
          coords={{ lat: 37.5, lng: 127.03 }}
          geoStatus="ready"
          geoError={null}
          triggerMode="manual"
        />
      </Wrapper>,
    );

    const triggerButton = screen.getByRole("button", {
      name: "근처 도서관 소장 확인",
    });
    expect(triggerButton).toBeInTheDocument();
    expect(requestCount).toBe(0);

    fireEvent.click(triggerButton);

    await waitFor(() => {
      expect(screen.getByText("강남구립도서관")).toBeInTheDocument();
    });
    expect(requestCount).toBe(1);
    expect(capturedLimit).toBe("3");
  });

  it("discoverApi: fetchPopularBooks가 kdc 쿼리 파라미터와 함께 MSW 모킹 응답을 정상 파싱한다", async () => {
    const result = await fetchPopularBooks("8");
    expect(result.mode).toBe("live");
    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.title).toBe("1984");
    expect(result.items[0]?.kdcCode).toBe("8");
  });
});
