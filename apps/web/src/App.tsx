import { Suspense, lazy, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, useSearchParams } from "react-router-dom";
import { AuthProvider } from "./features/auth/provider/AuthProvider";
import { fetchUserBooks } from "./features/books/detail/api/userBookApi";
import { writeCachedUserBooks } from "./features/books/detail/lib/userBooksCache";
import { getProfileNickname } from "./features/profile/api/profileApi";
import { writeCachedProfileNickname } from "./features/profile/lib/profileNicknameCache";
import AppRouter from "./router";
import { Toaster } from "./components/ui/sonner";
import MobileBottomNav from "./features/home/components/MobileBottomNav";
import PwaThemeColorSync from "./features/pwa/PwaThemeColorSync";

const BookDetailModalHost = lazy(
  () => import("./features/books/detail/components/BookDetailModalHost"),
);

function BookDetailModalGate() {
  const [searchParams] = useSearchParams();
  const hasBookId = Boolean(searchParams.get("bookId"));
  const [shouldMount, setShouldMount] = useState(hasBookId);

  if (hasBookId && !shouldMount) {
    setShouldMount(true);
  }

  if (!shouldMount) return null;

  return (
    <Suspense fallback={null}>
      <BookDetailModalHost />
    </Suspense>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

// HomePage 청크 로드와 동시에 도서 목록 API를 병렬 선제 페치해 직렬 워터폴 단축
function prefetchStoredUserBooks() {
  if (typeof window === "undefined") return;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) {
        continue;
      }
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { user?: { id?: string } } | null;
      const userId = parsed?.user?.id;
      if (userId) {
        void queryClient.prefetchQuery({
          queryKey: ["userBooks", userId],
          queryFn: async () => {
            const books = await fetchUserBooks(userId);
            writeCachedUserBooks(userId, books);
            return books;
          },
          staleTime: 30_000,
        });
        void queryClient.prefetchQuery({
          queryKey: ["profileNickname", userId],
          queryFn: async () => {
            const { nickname, error } = await getProfileNickname(userId);
            if (error) throw error;
            writeCachedProfileNickname(userId, nickname);
            return nickname;
          },
          staleTime: 5 * 60 * 1000,
        });
        return;
      }
    }
  } catch {
    // ignore
  }
}

prefetchStoredUserBooks();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <BrowserRouter>
          <PwaThemeColorSync />
          <AuthProvider>
            <a
              href="#main-content"
              className="focus:bg-bg-elevated focus:text-text-primary focus:ring-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:shadow-lg focus:ring-2 focus:outline-none"
            >
              본문으로 건너뛰기
            </a>
            <Toaster position="top-center" />
            <BookDetailModalGate />
            <div className="bg-bg-base min-h-dvh w-full">
              <div className="flex min-h-dvh w-full min-w-0 flex-col">
                <div className="flex w-full min-w-0 flex-1 items-center justify-center">
                  <AppRouter />
                </div>
              </div>
            </div>
            <MobileBottomNav />
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
