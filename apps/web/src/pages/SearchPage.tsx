import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BookPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Search,
  SearchX,
  X,
} from "lucide-react";
import StateFallback from "@/components/StateFallback";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { useBookDetailNavigation } from "@/features/books/detail/hooks/useBookDetailNavigation";
import {
  fallbackToProxiedThumbnail,
  toDirectThumbnailSrc,
} from "@/features/books/lib/thumbnailProxy";
import { searchCombinedBooks } from "@/features/books/search/api/searchCombinedBooks";
import { useDebouncedValue } from "@/features/books/search/hooks/useDebouncedValue";
import { generateBookKey } from "@/features/books/search/lib/merge";
import type { SearchBook } from "@/features/books/search/lib/types";
import SearchBar from "@/features/books/search/components/SearchBar";
import NearbyLibraryToggle from "@/features/books/search/components/NearbyLibraryToggle";
import NearbyLibraryPanel from "@/features/books/search/components/NearbyLibraryPanel";
import BookDescriptionText from "@/features/books/search/components/BookDescriptionText";
import { useNearbyLibraryPreference } from "@/features/books/search/hooks/useNearbyLibraryPreference";
import { useInfiniteSlice } from "@/features/home/hooks/useInfiniteSlice";

const SEARCH_PAGE_SIZE = 10;
const AUTO_SEARCH_DEBOUNCE_MS = 350;
const AUTO_SEARCH_MIN_LENGTH = 2;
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

  const urlQuery = (searchParams.get("q") ?? "").trim();
  const [query, setQuery] = useState(urlQuery);
  const [settledQuery, setSettledQuery] = useState(urlQuery);
  const [manualQuery, setManualQuery] = useState<string | null>(
    urlQuery || null,
  );
  const queryRef = useRef(urlQuery);
  const lastWrittenUrlQueryRef = useRef<string | null>(null);
  const isComposingRef = useRef(false);
  const [includeVariants, setIncludeVariants] = useState(false);
  const [expandedDescriptionKey, setExpandedDescriptionKey] = useState<
    string | null
  >(null);
  const [expandedLibraryKey, setExpandedLibraryKey] = useState<string | null>(
    null,
  );
  const [recentQueries, setRecentQueries] = useState<string[]>(() =>
    loadRecentQueries(),
  );
  const nearbyLibrary = useNearbyLibraryPreference();

  const trimmedQuery = query.trim();
  const debouncedQuery = useDebouncedValue(
    settledQuery,
    AUTO_SEARCH_DEBOUNCE_MS,
  );
  const autoQuery =
    trimmedQuery.length >= AUTO_SEARCH_MIN_LENGTH &&
    debouncedQuery.length >= AUTO_SEARCH_MIN_LENGTH
      ? debouncedQuery
      : "";
  const activeQuery = manualQuery !== null ? manualQuery : autoQuery;

  useEffect(() => {
    if (manualQuery !== null || !autoQuery || autoQuery === urlQuery) return;
    const next = new URLSearchParams(searchParams);
    next.set("q", autoQuery);
    lastWrittenUrlQueryRef.current = autoQuery;
    setSearchParams(next, { replace: true });
  }, [autoQuery, manualQuery, searchParams, setSearchParams, urlQuery]);

  // 뒤로가기 등 URL이 외부에서 바뀌면 입력/검색 상태를 URL에 맞춘다.
  const prevUrlQueryRef = useRef(urlQuery);
  useEffect(() => {
    if (prevUrlQueryRef.current === urlQuery) return;
    prevUrlQueryRef.current = urlQuery;
    if (urlQuery === lastWrittenUrlQueryRef.current) {
      lastWrittenUrlQueryRef.current = null;
      return;
    }
    if (urlQuery === queryRef.current.trim()) return;
    queryRef.current = urlQuery;
    setQuery(urlQuery);
    setSettledQuery(urlQuery);
    setManualQuery(urlQuery || null);
  }, [urlQuery]);

  const {
    data: books = [],
    isFetching,
    isPlaceholderData,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["bookSearch", activeQuery, includeVariants],
    queryFn: ({ signal }) =>
      searchCombinedBooks(activeQuery, { includeVariants, signal }),
    enabled: Boolean(activeQuery),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const resultBooks = activeQuery ? books : [];
  const loading =
    Boolean(activeQuery) && isFetching && resultBooks.length === 0;
  const {
    visibleItems: visibleBooks,
    hasMore,
    sentinelRef: loadMoreSentinelRef,
  } = useInfiniteSlice(
    resultBooks,
    SEARCH_PAGE_SIZE,
    `${activeQuery}|${includeVariants}`,
  );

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

  function handleQueryChange(nextValue: string) {
    queryRef.current = nextValue;
    setQuery(nextValue);
    setManualQuery(null);
    setExpandedDescriptionKey(null);
    setExpandedLibraryKey(null);

    const nextTrimmed = nextValue.trim();
    if (!isComposingRef.current) {
      setSettledQuery(nextTrimmed);
    }
    if (!nextTrimmed && urlQuery) {
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      lastWrittenUrlQueryRef.current = "";
      setSearchParams(next, { replace: true });
    }
  }

  function handleCompositionStart() {
    isComposingRef.current = true;
  }

  function handleCompositionEnd() {
    isComposingRef.current = false;
    setSettledQuery(queryRef.current.trim());
  }

  function runSearch(rawQuery: string) {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    const isSameErrorRetry = trimmed === activeQuery && isError;
    queryRef.current = trimmed;
    setQuery(trimmed);
    setSettledQuery(trimmed);
    setManualQuery(trimmed);
    recordRecentQuery(trimmed);
    setExpandedDescriptionKey(null);
    setExpandedLibraryKey(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("q", trimmed);
    lastWrittenUrlQueryRef.current = trimmed;
    setSearchParams(nextParams, { replace: true });

    if (isSameErrorRetry) {
      void refetch();
    }
  }

  function handleSubmit() {
    runSearch(query);
  }

  function handleToggleDescription(key: string) {
    if (expandedDescriptionKey !== key && activeQuery) {
      recordRecentQuery(activeQuery);
    }
    setExpandedDescriptionKey((prev) => (prev === key ? null : key));
  }

  function handleToggleLibrary(key: string) {
    if (expandedLibraryKey !== key && activeQuery) {
      recordRecentQuery(activeQuery);
    }
    setExpandedLibraryKey((prev) => (prev === key ? null : key));
  }

  async function handleRegister(book: SearchBook) {
    if (activeQuery) {
      recordRecentQuery(activeQuery);
    }
    try {
      const userBookId = await registerBookToast(book);
      if (userBookId) {
        openBookDetail(userBookId);
      }
    } catch {
      errorToast("책 추가에 실패했습니다. 잠시 후 다시 시도해보세요.");
    }
  }

  return (
    <div className="bg-bg-base flex min-h-dvh w-full flex-col overflow-x-clip">
      <header className="border-border-default bg-bg-base/95 sticky top-0 z-20 border-b pt-[env(safe-area-inset-top)] backdrop-blur-sm">
        <div className="mx-auto w-full max-w-3xl px-4 py-2.5 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]">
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
                onChange={handleQueryChange}
                onSubmit={handleSubmit}
                onFocus={() => {}}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
                autoFocus={!searchParams.get("bookId")}
              />
            </div>
          </div>

          <NearbyLibraryToggle
            enabled={nearbyLibrary.enabled}
            onToggle={nearbyLibrary.toggle}
            geoStatus={nearbyLibrary.geoStatus}
            geoError={nearbyLibrary.geoError}
            onRefreshLocation={nearbyLibrary.refreshLocation}
            includeVariants={includeVariants}
            onToggleVariants={() => {
              setIncludeVariants((prev) => !prev);
              setExpandedDescriptionKey(null);
              setExpandedLibraryKey(null);
            }}
          />
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-3xl min-w-0 flex-1 px-4 pt-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] focus:outline-none sm:px-6 sm:pr-[max(1.5rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))]"
      >
        <h1 className="sr-only">도서 검색</h1>
        {!activeQuery ? (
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
                    className="border-border-default bg-bg-surface inline-flex min-h-11 max-w-full min-w-0 items-center rounded-full border pr-1 pl-3.5"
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
          <StateFallback
            variant="plain"
            tone="danger"
            role="alert"
            icon={AlertCircle}
            title={
              queryError instanceof Error
                ? queryError.message
                : "검색 중 오류가 발생했습니다."
            }
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
              >
                다시 시도
              </Button>
            }
            className="py-16"
          />
        ) : resultBooks.length === 0 ? (
          <StateFallback
            variant="plain"
            icon={SearchX}
            title="검색 결과가 없습니다."
            description="다른 키워드로 다시 시도해보세요."
            className="py-20"
          />
        ) : (
          <div
            className={`space-y-3 transition-opacity ${
              isPlaceholderData ? "opacity-70" : ""
            }`}
          >
            <p
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="typo-caption text-text-tertiary px-1"
            >
              검색 결과 {resultBooks.length}건
            </p>

            <ul className="space-y-2.5">
              {visibleBooks.map((book, index) => {
                const key = `${generateBookKey(book)}-${book.source}-${index}`;
                const isDescriptionExpanded = expandedDescriptionKey === key;
                const isLibraryExpanded =
                  nearbyLibrary.enabled && expandedLibraryKey === key;
                const thumbnailSrc = toDirectThumbnailSrc(book.image);

                return (
                  <li
                    key={key}
                    className="border-border-default bg-bg-surface hover:border-border-hover overflow-hidden rounded-xl border transition-colors"
                  >
                    <div className="flex items-center gap-3 p-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-hidden="true"
                          onClick={() => handleToggleDescription(key)}
                          className="shrink-0 cursor-pointer focus-visible:outline-none"
                        >
                          {thumbnailSrc ? (
                            <img
                              src={thumbnailSrc}
                              alt={book.title}
                              loading={index < 5 ? "eager" : "lazy"}
                              fetchPriority={
                                index < 2 ? "high" : index < 5 ? "auto" : "low"
                              }
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={(event) => {
                                fallbackToProxiedThumbnail(
                                  event.currentTarget,
                                  book.image,
                                );
                              }}
                              className="bg-bg-surface-subtitle border-border-default h-18 w-12 shrink-0 rounded-md border object-cover"
                            />
                          ) : (
                            <div className="bg-bg-surface-subtitle border-border-default h-18 w-12 shrink-0 rounded-md border" />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <p className="typo-label-md text-text-primary line-clamp-2 font-medium">
                            {book.title}
                          </p>
                          <p className="typo-label-sm text-text-secondary mt-0.5 truncate">
                            {book.publisher
                              ? `${book.author} · ${book.publisher}`
                              : book.author}
                          </p>

                          <div className="mt-1.5 flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              aria-expanded={isDescriptionExpanded}
                              onClick={() => handleToggleDescription(key)}
                              className="typo-caption text-text-tertiary hover:text-text-primary focus-visible:ring-ring/50 inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition-colors outline-none focus-visible:ring-2"
                            >
                              {isDescriptionExpanded ? (
                                <>
                                  책 소개 접기
                                  <span className="sr-only">
                                    {" "}
                                    ({book.title})
                                  </span>
                                  <ChevronUp
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                </>
                              ) : (
                                <>
                                  책 소개 보기
                                  <span className="sr-only">
                                    {" "}
                                    ({book.title})
                                  </span>
                                  <ChevronDown
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                </>
                              )}
                            </button>

                            {nearbyLibrary.enabled ? (
                              <button
                                type="button"
                                aria-expanded={isLibraryExpanded}
                                onClick={() => handleToggleLibrary(key)}
                                className="typo-caption text-accent-indigo-text focus-visible:ring-ring/50 inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 font-medium transition-opacity outline-none hover:opacity-80 focus-visible:ring-2"
                              >
                                <MapPin
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                                {isLibraryExpanded ? (
                                  <>
                                    근처 도서관 접기
                                    <ChevronUp
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </>
                                ) : (
                                  <>
                                    근처 도서관
                                    <ChevronDown
                                      className="size-3.5"
                                      aria-hidden="true"
                                    />
                                  </>
                                )}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>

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

                    {isDescriptionExpanded ? (
                      <div className="border-border-default bg-bg-elevated border-t px-3.5 py-3">
                        <div className="border-border-default border-l-2 pl-3">
                          <BookDescriptionText
                            description={book.description}
                            isbn={book.isbn}
                          />
                        </div>
                      </div>
                    ) : null}

                    {isLibraryExpanded ? (
                      <div className="border-border-default bg-bg-elevated border-t px-3.5 py-3">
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
              <div
                ref={loadMoreSentinelRef}
                aria-hidden="true"
                className="h-4 w-full"
              />
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
