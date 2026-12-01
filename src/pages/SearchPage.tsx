import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  BookPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { useBookDetailNavigation } from "@/features/books/detail/hooks/useBookDetailNavigation";
import { toProxiedThumbnailSrc } from "@/features/books/lib/thumbnailProxy";
import { searchCombinedBooks } from "@/features/books/search/api/searchCombinedBooks";
import { generateBookKey } from "@/features/books/search/lib/merge";
import type { SearchBook } from "@/features/books/search/lib/types";
import SearchBar from "@/features/books/search/components/SearchBar";
import NearbyLibraryToggle from "@/features/books/search/components/NearbyLibraryToggle";
import NearbyLibraryPanel from "@/features/books/search/components/NearbyLibraryPanel";
import { useNearbyLibraryPreference } from "@/features/books/search/hooks/useNearbyLibraryPreference";

const INITIAL_VISIBLE_COUNT = 10;
const LOAD_MORE_STEP = 10;
const RECENT_SEARCH_STORAGE_KEY = "booklog:recent-search-queries";
const MAX_RECENT_QUERIES = 6;

function loadRecentQueries(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const trimmed = item.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
      if (result.length >= MAX_RECENT_QUERIES) break;
    }
    return result;
  } catch {
    return [];
  }
}

function saveRecentQueries(queries: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      RECENT_SEARCH_STORAGE_KEY,
      JSON.stringify(queries),
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export default function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { openBook: openBookDetail } = useBookDetailNavigation();
  const { registerBookToast, errorToast } = useToast();

  const submittedQuery = (searchParams.get("q") ?? "").trim();
  const [query, setQuery] = useState(submittedQuery);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
  const [recentQueries, setRecentQueries] = useState<string[]>(() =>
    loadRecentQueries(),
  );
  const nearbyLibrary = useNearbyLibraryPreference();

  const {
    data: books = [],
    isFetching,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["bookSearch", submittedQuery, false],
    queryFn: ({ signal }) =>
      searchCombinedBooks(submittedQuery, { includeVariants: false, signal }),
    enabled: Boolean(submittedQuery),
    staleTime: 60_000,
  });

  const loading = Boolean(submittedQuery) && isFetching;
  const visibleBooks = books.slice(0, visibleCount);
  const hasMore = books.length > visibleCount;

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate("/home", { replace: true });
  }

  function recordRecentQuery(term: string) {
    setRecentQueries((prev) => {
      const next = [term, ...prev.filter((item) => item !== term)].slice(
        0,
        MAX_RECENT_QUERIES,
      );
      saveRecentQueries(next);
      return next;
    });
  }

  function removeRecentQuery(term: string) {
    setRecentQueries((prev) => {
      const next = prev.filter((item) => item !== term);
      saveRecentQueries(next);
      return next;
    });
  }

  function clearRecentQueries() {
    setRecentQueries([]);
    saveRecentQueries([]);
  }

  function runSearch(rawQuery: string) {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    const isSameErrorRetry = trimmed === submittedQuery && isError;
    setQuery(trimmed);
    recordRecentQuery(trimmed);
    setExpandedKey(null);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
    setSearchParams({ q: trimmed }, { replace: Boolean(submittedQuery) });

    if (isSameErrorRetry) {
      void refetch();
    }
  }

  function handleSubmit() {
    runSearch(query);
  }

  async function handleRegister(book: SearchBook) {
    try {
      await registerBookToast(book, {
        onOpenDetail: (userBookId) => {
          openBookDetail(userBookId);
        },
      });
    } catch {
      errorToast("책 추가에 실패했습니다. 잠시 후 다시 시도해보세요.");
    }
  }

  return (
    <div className="bg-bg-base flex min-h-dvh w-full flex-col overflow-x-hidden">
      <header className="border-border-default bg-bg-base/95 sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto w-full max-w-3xl px-3 py-2.5 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))]">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="button"
              variant="iconGhost"
              size="icon"
              aria-label="뒤로 가기"
              onClick={handleBack}
              className="size-11 shrink-0 rounded-full"
            >
              <ArrowLeft className="size-5" />
            </Button>

            <div className="min-w-0 flex-1">
              <SearchBar
                query={query}
                onChange={setQuery}
                onSubmit={handleSubmit}
                onFocus={() => {}}
                autoFocus
              />
            </div>
          </div>

          <NearbyLibraryToggle
            enabled={nearbyLibrary.enabled}
            onToggle={nearbyLibrary.toggle}
            geoStatus={nearbyLibrary.geoStatus}
            geoError={nearbyLibrary.geoError}
            onRefreshLocation={nearbyLibrary.refreshLocation}
          />
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 pt-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
        {!submittedQuery ? (
          recentQueries.length > 0 ? (
            <section aria-label="최근 검색어" className="min-w-0 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="typo-label-sm text-text-secondary inline-flex items-center gap-1.5 font-medium">
                  <Clock className="size-3.5 shrink-0" aria-hidden="true" />
                  최근 검색어
                </h2>
                <button
                  type="button"
                  onClick={clearRecentQueries}
                  className="typo-caption text-text-tertiary hover:text-text-primary inline-flex min-h-11 shrink-0 cursor-pointer items-center px-2 transition-colors"
                >
                  전체 삭제
                </button>
              </div>

              <ul className="flex flex-wrap gap-2">
                {recentQueries.map((term) => (
                  <li
                    key={term}
                    className="border-border-default bg-bg-surface inline-flex min-h-11 max-w-full min-w-0 items-center rounded-full border pl-3.5 pr-1"
                  >
                    <button
                      type="button"
                      onClick={() => runSearch(term)}
                      className="typo-label-sm text-text-primary min-h-11 min-w-0 flex-1 cursor-pointer truncate py-2 text-left"
                    >
                      {term}
                    </button>
                    <button
                      type="button"
                      aria-label={`최근 검색어 ${term} 삭제`}
                      onClick={() => removeRecentQuery(term)}
                      className="text-text-tertiary hover:bg-bg-surface-hover hover:text-text-primary inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-20 text-center">
              <Search
                className="text-text-tertiary size-8"
                aria-hidden="true"
              />
              <p className="typo-body-sm text-text-secondary">
                책 제목이나 저자를 입력해 검색해보세요.
              </p>
            </div>
          )
        ) : loading ? (
          <div className="space-y-3" role="status" aria-live="polite">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="border-border-default bg-bg-surface flex animate-pulse items-center gap-3 rounded-xl border p-3"
              >
                <div className="bg-bg-surface-subtitle h-18 w-12 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="bg-bg-surface-subtitle h-4 w-3/4 rounded" />
                  <div className="bg-bg-surface-subtitle h-3 w-1/2 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <p role="alert" className="typo-label-md text-status-danger">
              {queryError instanceof Error
                ? queryError.message
                : "검색 중 오류가 발생했습니다."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              다시 시도
            </Button>
          </div>
        ) : books.length === 0 ? (
          <div className="py-20 text-center">
            <p className="typo-label-md text-text-secondary whitespace-pre-line">
              {"검색 결과가 없습니다.\n다른 키워드로 다시 시도해보세요."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="typo-caption text-text-tertiary px-1">
              검색 결과 {books.length}건
            </p>

            <ul className="space-y-2.5">
              {visibleBooks.map((book, index) => {
                const key = `${generateBookKey(book)}-${book.source}-${index}`;
                const isExpanded = expandedKey === key;
                const thumbnailSrc = toProxiedThumbnailSrc(book.image);

                return (
                  <li
                    key={key}
                    className="border-border-default bg-bg-surface overflow-hidden rounded-xl border"
                  >
                    <div className="flex items-center gap-3 p-3">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedKey((prev) => (prev === key ? null : key))
                        }
                        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left focus-visible:outline-none"
                      >
                        {thumbnailSrc ? (
                          <img
                            src={thumbnailSrc}
                            alt={book.title}
                            loading={index < 5 ? "eager" : "lazy"}
                            decoding="async"
                            className="bg-bg-surface-subtitle h-18 w-12 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="bg-bg-surface-subtitle h-18 w-12 shrink-0 rounded-md" />
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="typo-label-md text-text-primary line-clamp-2 font-medium">
                            {book.title}
                          </p>
                          <p className="typo-label-sm text-text-secondary mt-0.5 truncate">
                            {book.publisher
                              ? `${book.author} · ${book.publisher}`
                              : book.author}
                          </p>
                          <span className="typo-caption text-text-tertiary mt-1 inline-flex items-center gap-0.5">
                            {isExpanded ? (
                              <>
                                접기
                                <ChevronUp className="size-3.5" aria-hidden="true" />
                              </>
                            ) : (
                              <>
                                {nearbyLibrary.enabled
                                  ? "소개 · 근처 도서관 보기"
                                  : "책 소개 보기"}
                                <ChevronDown className="size-3.5" aria-hidden="true" />
                              </>
                            )}
                          </span>
                        </div>
                      </button>

                      <Button
                        type="button"
                        variant="iconGhost"
                        size="icon"
                        aria-label={`${book.title} 추가`}
                        onClick={() => void handleRegister(book)}
                        className="size-11 shrink-0 rounded-full"
                      >
                        <BookPlus className="size-5" />
                      </Button>
                    </div>

                    {isExpanded ? (
                      <div className="border-border-default bg-bg-elevated border-t px-3.5 py-3">
                        <div className="border-border-default border-l-2 pl-3">
                          {book.description ? (
                            <p className="typo-caption text-text-secondary break-keep">
                              {book.description}
                            </p>
                          ) : (
                            <p className="typo-caption text-text-secondary">
                              책 소개가 제공되지 않습니다.
                            </p>
                          )}
                        </div>

                        <NearbyLibraryPanel
                          book={book}
                          enabled={nearbyLibrary.enabled}
                          coords={nearbyLibrary.coords}
                          geoStatus={nearbyLibrary.geoStatus}
                          geoError={nearbyLibrary.geoError}
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {hasMore ? (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    setVisibleCount((prev) => prev + LOAD_MORE_STEP)
                  }
                  className="w-full max-w-xs"
                >
                  더 보기 ({visibleBooks.length} / {books.length})
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
