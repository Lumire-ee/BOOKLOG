import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { AlertCircle, BookOpen, BookPlus } from "lucide-react";
import SegmentedTabs from "@/components/SegmentedTabs";
import StateFallback from "@/components/StateFallback";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Logout } from "@/features/auth/api/authApi";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useBookDetailNavigation } from "@/features/books/detail/hooks/useBookDetailNavigation";
import {
  fallbackToProxiedThumbnail,
  toDirectThumbnailSrc,
} from "@/features/books/lib/thumbnailProxy";
import type { SearchBook } from "@/features/books/search/lib/types";
import {
  fetchPopularBooks,
  fetchRecommendedBooks,
  type DiscoverBookItem,
} from "@/features/discover/api/discoverApi";
import HomeHeader from "@/features/home/components/HomeHeader";
import GuestModeBanner from "@/features/guest/components/GuestModeBanner";
import { useToast } from "@/hooks/useToast";
import { useUserBooks } from "@/hooks/useUserBooks";
import HomeLayout from "@/layouts/HomeLayout";
import { cn } from "@/lib/utils";
import { getKdcGenreLabel, KDC_GENRES } from "@/shared/constants/kdcGenres";

type DiscoverTab = "popular" | "recommended";

const DISCOVER_TABS: readonly {
  id: DiscoverTab;
  label: string;
}[] = [
  { id: "popular", label: "인기 대출 도서" },
  { id: "recommended", label: "추천 도서" },
];

function DiscoverBookCover({
  src,
  title,
  isPriority = false,
}: {
  src: string;
  title: string;
  isPriority?: boolean;
}) {
  const directSrc = toDirectThumbnailSrc(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(directSrc) && failedSrc !== directSrc;

  if (!showImage) {
    return (
      <div
        aria-hidden="true"
        className="bg-bg-surface-subtitle text-text-tertiary border-border-default flex h-28 w-20 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border px-1.5 text-center"
      >
        <BookOpen className="size-5" />
        <span className="typo-caption line-clamp-2 text-[10px] leading-tight">
          표지 없음
        </span>
      </div>
    );
  }

  return (
    <img
      src={directSrc}
      alt={title}
      loading={isPriority ? "eager" : "lazy"}
      fetchPriority={isPriority ? "high" : "low"}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={(event) => {
        const fellBack = fallbackToProxiedThumbnail(event.currentTarget, src);
        if (!fellBack) {
          setFailedSrc(directSrc);
        }
      }}
      className="bg-bg-surface-subtitle border-border-default h-28 w-20 shrink-0 rounded-lg border object-cover"
    />
  );
}

function toSearchBook(book: DiscoverBookItem): SearchBook {
  return {
    title: book.title,
    author: book.author,
    image: book.image,
    publisher: book.publisher,
    isbn: book.isbn13 || undefined,
    kdcCode: book.kdcCode || undefined,
    genre: book.genre || undefined,
    source: "kakao",
  };
}

function DiscoverSkeletonGrid() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="도서 목록을 불러오는 중"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="border-border-skeleton bg-bg-surface flex animate-pulse flex-col gap-4 rounded-xl border p-4"
        >
          <div className="flex gap-3">
            <div className="bg-bg-surface-hover h-28 w-20 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2 py-1">
              <div className="bg-bg-surface-hover h-4 w-16 rounded-full" />
              <div className="bg-bg-surface-hover h-4 w-5/6 rounded" />
              <div className="bg-bg-surface-hover h-3 w-2/3 rounded" />
              <div className="bg-bg-surface-hover h-3 w-1/2 rounded" />
            </div>
          </div>
          <div className="bg-bg-surface-hover h-9 w-full rounded-md" />
        </div>
      ))}
    </div>
  );
}

export default function DiscoverPage() {
  const { user, loading: authLoading } = useAuth();
  const { data: userBooks } = useUserBooks(user?.id ?? null);
  const navigate = useNavigate();
  const { openBook: openBookDetail } = useBookDetailNavigation();
  const { registerBookToast, errorToast } = useToast();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [activeTab, setActiveTab] = useState<DiscoverTab>("popular");
  const [selectedKdc, setSelectedKdc] = useState<string>("");
  const [addingKey, setAddingKey] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["discoverBooks", activeTab, selectedKdc],
    queryFn: ({ signal }) => {
      const kdcParam = selectedKdc || undefined;
      return activeTab === "popular"
        ? fetchPopularBooks(kdcParam, signal)
        : fetchRecommendedBooks(kdcParam, undefined, signal);
    },
    placeholderData: keepPreviousData,
    staleTime: (query) =>
      query.state.data?.mode === "demo" ? 0 : 10 * 60 * 1000,
  });

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await Logout();
      navigate("/", { replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  }

  async function handleAddToLibrary(book: DiscoverBookItem, itemKey: string) {
    if (addingKey) return;
    setAddingKey(itemKey);
    const isMobileViewport =
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 767px)").matches;
    try {
      const userBookId = await registerBookToast(
        toSearchBook(book),
        isMobileViewport
          ? {}
          : {
              onOpenDetail: (id) => {
                openBookDetail(id);
              },
            },
      );
      if (isMobileViewport && userBookId) {
        openBookDetail(userBookId);
      }
    } catch {
      errorToast("책 추가에 실패했습니다. 잠시 후 다시 시도해보세요.");
    } finally {
      setAddingKey(null);
    }
  }

  if (authLoading) return null;

  const books = data?.items ?? [];

  return (
    <HomeLayout
      header={
        <HomeHeader
          user={user}
          onLogout={() => void handleLogout()}
          isLoggingOut={isLoggingOut}
        />
      }
    >
      <div className="space-y-6">
        <h1 className="sr-only">도서 추천</h1>
        {!user ? <GuestModeBanner bookCount={userBooks.length} /> : null}
        <section className="space-y-5">
          <SegmentedTabs
            options={DISCOVER_TABS}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="도서 추천 분류"
            idPrefix="discover"
          />

          <div
            role="group"
            aria-label="KDC 장르 필터"
            className="-mx-1 flex [scrollbar-width:none] flex-nowrap items-center gap-1.5 overflow-x-auto px-1 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              aria-pressed={selectedKdc === ""}
              onClick={() => setSelectedKdc("")}
              className={cn(
                "typo-label-sm focus-visible:ring-ring/50 shrink-0 cursor-pointer rounded-full border px-3 py-1 transition-colors outline-none focus-visible:ring-2",
                selectedKdc === ""
                  ? "border-action-primary bg-action-primary text-text-inverse"
                  : "border-border-default bg-bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary",
              )}
            >
              전체
            </button>
            {KDC_GENRES.map((genre) => {
              const isSelected = selectedKdc === genre.code;
              return (
                <button
                  key={genre.code}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedKdc(genre.code)}
                  className={cn(
                    "typo-label-sm focus-visible:ring-ring/50 shrink-0 cursor-pointer rounded-full border px-3 py-1 transition-colors outline-none focus-visible:ring-2",
                    isSelected
                      ? "border-action-primary bg-action-primary text-text-inverse"
                      : "border-border-default bg-bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary",
                  )}
                >
                  {genre.label}
                </button>
              );
            })}
          </div>
        </section>

        <section
          role="tabpanel"
          id={`discover-panel-${activeTab}`}
          aria-labelledby={`discover-tab-${activeTab}`}
        >
          {isLoading ? (
            <DiscoverSkeletonGrid />
          ) : isError ? (
            <StateFallback
              variant="card"
              tone="danger"
              role="alert"
              icon={AlertCircle}
              title={
                error instanceof Error
                  ? error.message
                  : "도서 목록을 불러오지 못했습니다."
              }
              action={
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void refetch()}
                >
                  다시 시도
                </Button>
              }
            />
          ) : books.length === 0 ? (
            <StateFallback
              variant="card"
              icon={BookOpen}
              title="선택한 장르에 해당하는 도서가 없습니다."
              className="py-12"
            />
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {books.map((book, index) => {
                const itemKey = `${book.isbn13 || book.title}-${book.rank}-${index}`;
                const genreLabel =
                  book.genre?.trim() || getKdcGenreLabel(book.kdcCode);
                const rankNumber = book.rank > 0 ? book.rank : index + 1;
                const isTopRank = rankNumber <= 3;
                const isAdding = addingKey === itemKey;

                return (
                  <li
                    key={itemKey}
                    className="border-border-default bg-bg-surface hover:border-border-hover flex min-w-0 flex-col justify-between gap-4 rounded-xl border p-4 transition-colors"
                  >
                    <div className="flex gap-3.5">
                      <div className="relative shrink-0">
                        <DiscoverBookCover
                          src={book.image}
                          title={book.title}
                          isPriority={index < 6}
                        />
                        <span
                          className={cn(
                            "typo-caption absolute -top-2 -left-2 inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 font-semibold",
                            isTopRank
                              ? "bg-[#4f46c5] text-white"
                              : "bg-bg-elevated text-text-primary border-border-default border",
                          )}
                        >
                          {rankNumber}
                        </span>
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">{genreLabel}</Badge>
                          {typeof book.loanCount === "number" &&
                          book.loanCount > 0 ? (
                            <span className="typo-caption text-text-tertiary">
                              대출 {book.loanCount.toLocaleString("ko-KR")}건
                            </span>
                          ) : null}
                        </div>

                        <h2 className="typo-label-md text-text-primary line-clamp-2 font-semibold">
                          {book.title}
                        </h2>

                        <p className="typo-caption text-text-secondary flex min-w-0 items-center gap-2">
                          <span className="truncate">{book.author}</span>
                          {book.publisher ? (
                            <span className="text-text-tertiary max-w-[45%] shrink-0 truncate">
                              {book.publisher}
                            </span>
                          ) : null}
                        </p>

                        {book.reason ? (
                          <p className="typo-caption text-text-tertiary mt-auto line-clamp-2 pt-1">
                            {book.reason}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isAdding}
                      onClick={() => void handleAddToLibrary(book, itemKey)}
                      className="w-full gap-1.5"
                    >
                      <BookPlus className="size-4" aria-hidden="true" />
                      {isAdding ? "추가 중..." : "서재에 추가"}
                      <span className="sr-only"> ({book.title})</span>
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </HomeLayout>
  );
}
