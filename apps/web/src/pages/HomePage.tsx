import HomeLayout from "@/layouts/HomeLayout";
import HomeHeader from "@/features/home/components/HomeHeader";
import SearchWidget from "@/features/books/search/components/SearchWidget";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { fetchUserBookDetail } from "@/features/books/detail/api/userBookApi";
import { fetchPopularBooks } from "@/features/discover/api/discoverApi";
import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";
import {
  preloadDiscoverPage,
  preloadSearchPage,
  preloadStatsPage,
} from "@/shared/lib/routePreloaders";
import { Logout } from "@/features/auth/api/authApi";
import { useToast } from "@/hooks/useToast";
import type { SearchBook } from "@/features/books/search/lib/types";
import { useBookDetailNavigation } from "@/features/books/detail/hooks/useBookDetailNavigation";
import { useUserBooks } from "@/hooks/useUserBooks";
import HomeBookSection from "@/features/home/components/HomeBookSection";
import HomeLibrarySection from "@/features/home/components/HomeLibrarySection";
import GuestModeBanner from "@/features/guest/components/GuestModeBanner";
import SeasonalRecapBanner from "@/features/home/components/SeasonalRecapBanner";

export default function HomePage() {
  const queryClient = useQueryClient();
  const { openBook: openBookDetail } = useBookDetailNavigation();
  const { registerBookToast } = useToast();

  const { user, loading } = useAuth();
  const {
    data: userBooks,
    loading: booksLoading,
    isError: booksError,
  } = useUserBooks(user?.id ?? null);
  const navigate = useNavigate();

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const section1 = useMemo(
    () => userBooks.filter((item) => item.status === "reading"),
    [userBooks],
  );
  const section2 = useMemo(
    () => userBooks.filter((item) => item.status !== "reading"),
    [userBooks],
  );

  // 홈 진입 직후 Render 백엔드 선제 워밍 + 읽는 중 도서 상위 3권 메모 백그라운드 프리페치
  useEffect(() => {
    if (!user?.id) return;
    const timer = window.setTimeout(() => {
      void fetch(`${API_BASE_URL}/healthz`, { mode: "cors" }).catch(() => {});
      for (const book of section1.slice(0, 3)) {
        void queryClient.prefetchQuery({
          queryKey: ["userBookDetail", book.id],
          queryFn: () => fetchUserBookDetail(book.id),
          staleTime: 5 * 60 * 1000,
        });
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [queryClient, section1, user?.id]);

  // LCP 완료 후 유휴 시점에 다른 메인 탭 청크 및 인기 도서 데이터 선제 프리로드
  useEffect(() => {
    const idleTimer = window.setTimeout(() => {
      void preloadDiscoverPage();
      void preloadSearchPage();
      void preloadStatsPage();
      void queryClient.prefetchQuery({
        queryKey: ["discoverBooks", "popular", ""],
        queryFn: ({ signal }) => fetchPopularBooks(undefined, signal),
        staleTime: 10 * 60 * 1000,
      });
    }, 1500);
    return () => window.clearTimeout(idleTimer);
  }, [queryClient]);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await Logout();
      navigate("/", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  async function handleRegister(book: SearchBook) {
    await registerBookToast(book, {
      onOpenDetail: (userBookId) => {
        openBookDetail(userBookId);
      },
    });
  }

  if (loading) return null;

  return (
    <HomeLayout
      header={
        <HomeHeader
          user={user}
          onLogout={handleLogout}
          isLoggingOut={isLoggingOut}
        />
      }
    >
      <h1 className="sr-only">나의 독서 및 서재</h1>
      <section className="hidden w-full items-center justify-center sm:flex">
        <SearchWidget onRegister={handleRegister} />
      </section>

      {!user ? <GuestModeBanner bookCount={userBooks.length} /> : null}

      {!booksLoading && !booksError ? (
        <SeasonalRecapBanner userBooks={userBooks} />
      ) : null}

      <section className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-6">
        <HomeBookSection
          title="나의 독서"
          loading={booksLoading}
          isError={booksError}
          items={section1}
          emptyText="읽고 있는 책이 없습니다."
          onOpenBook={openBookDetail}
          layout="card"
          showQuickActions
        />
      </section>

      <section className="border-border-default bg-bg-surface rounded-xl border p-4 sm:p-6">
        <HomeLibrarySection
          userId={user?.id ?? null}
          loading={booksLoading}
          isError={booksError}
          items={section2}
          emptyText="읽을 책 / 다 읽은 책이 없습니다."
          onOpenBook={openBookDetail}
        />
      </section>
    </HomeLayout>
  );
}
