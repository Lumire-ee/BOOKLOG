// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
// vitest.config의 alias에 없는 의존성이라 apps/web의 설치본을 직접 참조한다.
import { BrowserRouter } from "../../../apps/web/node_modules/react-router-dom";
import { http, HttpResponse } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import BookDescriptionText from "@/features/books/search/components/BookDescriptionText";
import BookDetailModalHost from "@/features/books/detail/components/BookDetailModalHost";
import { server } from "../../mocks/server";

vi.mock("@/hooks/useBookDetail", () => ({
  useBookDetail: () => ({ data: null }),
}));

vi.mock("@/features/books/detail/components/BookDetailModalContent", () => ({
  default: () => <div data-testid="detail-content">detail</div>,
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>{children}</BrowserRouter>
      </QueryClientProvider>
    );
  };
}

beforeAll(() => server.listen({ onUnhandledRequest: "bypass" }));
afterEach(() => {
  server.resetHandlers();
  window.history.pushState({}, "", "/");
});
afterAll(() => server.close());

describe("BookDescriptionText", () => {
  beforeEach(() => {
    // jsdom은 레이아웃이 없으므로 말줄임 버튼이 보이도록 오버플로를 흉내낸다.
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(100);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("초기 description이 있으면 정보나루 조회 없이 원문을 유지한 채 펼친다", async () => {
    const requestSpy = vi.fn();
    server.use(
      http.get("*/api/books/description", () => {
        requestSpy();
        return HttpResponse.json({
          isbn13: "9788937460777",
          description: "정보나루의 다른 소개",
        });
      }),
    );

    const user = userEvent.setup();
    render(
      <BookDescriptionText
        description="<p>원문 &amp; 소개</p>"
        isbn="9788937460777"
      />,
      { wrapper: createWrapper() },
    );

    expect(screen.getByText("원문 & 소개")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "책 소개 전문 보기" }));

    expect(screen.getByText("원문 & 소개")).toBeTruthy();
    expect(screen.getByRole("button", { name: "접기" })).toBeTruthy();
    expect(screen.queryByText("정보나루의 다른 소개")).toBeNull();
    expect(requestSpy).not.toHaveBeenCalled();
  });

  it("description이 비어 있을 때만 fallback 소개를 조회해 표시한다", async () => {
    const requestSpy = vi.fn();
    server.use(
      http.get("*/api/books/description", () => {
        requestSpy();
        return HttpResponse.json({
          isbn13: "9788937460777",
          description: "정보나루 소개 본문",
        });
      }),
    );

    render(<BookDescriptionText description="" isbn="9788937460777" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() =>
      expect(screen.getByText("정보나루 소개 본문")).toBeTruthy(),
    );
    expect(requestSpy).toHaveBeenCalledTimes(1);
  });

  it("fallback도 없으면 제공되지 않음 문구를 표시한다", async () => {
    server.use(
      http.get("*/api/books/description", () =>
        HttpResponse.json({ isbn13: "9788937460777", description: null }),
      ),
    );

    render(<BookDescriptionText description="" isbn="9788937460777" />, {
      wrapper: createWrapper(),
    });

    await waitFor(() =>
      expect(screen.getByText("책 소개가 제공되지 않습니다.")).toBeTruthy(),
    );
  });
});

describe("BookDetailModalHost", () => {
  it("bookId가 열린 상태에서 popstate로 bookId가 제거되면 즉시 언마운트된다", async () => {
    window.history.pushState({}, "", "/?bookId=ub-1");

    render(<BookDetailModalHost />, { wrapper: createWrapper() });

    await waitFor(() =>
      expect(
        document.querySelector('[data-slot="dialog-content"]'),
      ).not.toBeNull(),
    );

    await act(async () => {
      window.history.pushState({}, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    await waitFor(() =>
      expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull(),
    );
  });
});
