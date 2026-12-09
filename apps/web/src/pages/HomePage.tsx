import HomeLayout from "@/layouts/HomeLayout";
import HomeHeader from "@/features/home/components/HomeHeader";
import SearchWidget from "@/features/books/search/components/SearchWidget";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Logout } from "@/features/auth/api/authApi";
import { useToast } from "@/hooks/useToast";
import type { SearchBook } from "@/features/books/search/lib/types";
import { useBookDetailNavigation } from "@/features/books/detail/hooks/useBookDetailNavigation";
import { useUserBooks } from "@/hooks/useUserBooks";
import HomeBookSection from "@/features/home/components/HomeBookSection";
import HomeLibrarySection from "@/features/home/components/HomeLibrarySection";
import GuestModeBanner from "@/features/guest/components/GuestModeBanner";

export default function HomePage() {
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
      <section className="flex w-full items-center justify-center">
        <SearchWidget onRegister={handleRegister} />
      </section>

      {!user ? <GuestModeBanner bookCount={userBooks.length} /> : null}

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
