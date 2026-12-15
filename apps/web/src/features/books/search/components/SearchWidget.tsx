import { useEffect, useRef, useState } from "react";
import { AlertCircle, SearchX } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { searchCombinedBooks } from "../api/searchCombinedBooks";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import type { SearchBook } from "../lib/types";
import SearchBar from "./SearchBar";
import SearchDropdownSkeleton from "./SearchDropdownSkeleton";
import SearchDropdownPanel from "./SearchDropdownPanel";
import SearchResultList from "./SearchResultList";
import SearchResultPreview from "./SearchResultPreview";
import NearbyLibraryToggle from "./NearbyLibraryToggle";
import { useNearbyLibraryPreference } from "../hooks/useNearbyLibraryPreference";

const PAGE_SIZE = 5;
const AUTO_SEARCH_DEBOUNCE_MS = 350;
const AUTO_SEARCH_MIN_LENGTH = 2;
const EMPTY_QUERY_ERROR =
  "찾으시는 책이 무엇인가요?\n제목이나 저자를 입력해보세요";

type Props = {
  onSelectBook?: (book: SearchBook) => void;
  onRegister?: (book: SearchBook) => Promise<void>;
  className?: string;
};

export default function SearchWidget({
  onSelectBook,
  onRegister,
  className,
}: Props) {
  const { errorToast } = useToast();
  const [query, setQuery] = useState("");
  const [settledQuery, setSettledQuery] = useState("");
  const [manualQuery, setManualQuery] = useState<string | null>(null);
  const queryRef = useRef("");
  const isComposingRef = useRef(false);
  const [includeVariants, setIncludeVariants] = useState(false);
  const [open, setOpen] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [hoveredBook, setHoveredBook] = useState<SearchBook | null>(null);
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

  const hasActiveQuery = Boolean(activeQuery);
  const resultBooks = hasActiveQuery ? books : [];
  const loading = hasActiveQuery && isFetching && resultBooks.length === 0;
  const error =
    hasSubmitted && !activeQuery
      ? EMPTY_QUERY_ERROR
      : hasActiveQuery && isError
        ? queryError instanceof Error
          ? queryError.message
          : "검색 중 오류가 발생했습니다."
        : undefined;

  const hasResults = hasActiveQuery && resultBooks.length > 0;
  const activeBook = hoveredBook ?? (hasResults ? resultBooks[0] : null);
  const showErrorState =
    (hasSubmitted || hasActiveQuery) &&
    !loading &&
    Boolean(error) &&
    !hasResults;
  const showEmptyState =
    hasActiveQuery &&
    !isFetching &&
    !error &&
    !hasResults &&
    activeQuery.length > 0;
  const shouldShowDropdown =
    open && (loading || hasResults || showErrorState || showEmptyState);

  const totalPages = Math.ceil(resultBooks.length / PAGE_SIZE);
  const safePageIndex =
    totalPages > 0 ? Math.min(pageIndex, totalPages - 1) : 0;
  const visibleBooks = resultBooks.slice(
    safePageIndex * PAGE_SIZE,
    (safePageIndex + 1) * PAGE_SIZE,
  );

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handleClickOutside);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleQueryChange(nextValue: string) {
    queryRef.current = nextValue;
    setQuery(nextValue);
    setManualQuery(null);
    setHasSubmitted(false);
    setPageIndex(0);
    setHoveredBook(null);
    if (!isComposingRef.current) {
      setSettledQuery(nextValue.trim());
    }
    if (nextValue.trim().length > 0) {
      setOpen(true);
    }
  }

  function handleCompositionStart() {
    isComposingRef.current = true;
  }

  function handleCompositionEnd() {
    isComposingRef.current = false;
    setSettledQuery(queryRef.current.trim());
  }

  function handleSubmit() {
    const trimmed = query.trim();
    const shouldRefetchSameQuery =
      Boolean(trimmed) && trimmed === activeQuery && isError;

    setManualQuery(trimmed);
    setSettledQuery(trimmed);
    setHasSubmitted(true);
    setPageIndex(0);
    setHoveredBook(null);
    setOpen(true);

    if (shouldRefetchSameQuery) {
      void refetch();
    }
  }

  async function handleSelect(book: SearchBook) {
    setOpen(false);
    setHoveredBook(null);

    try {
      await onRegister?.(book);
      onSelectBook?.(book);
    } catch {
      errorToast("책 추가에 실패했습니다. 잠시 후 다시 시도해보세요.");
    }
  }

  return (
    <div
      ref={containerRef}
      className={className ?? "relative w-full max-w-full min-w-0"}
    >
      {/* Mobile: 전용 검색 페이지(/search)로 이동하는 트리거 */}
      <Link
        to="/search"
        aria-label="도서 검색 페이지로 이동"
        className="border-accent-indigo/65 bg-bg-surface text-text-secondary focus-visible:ring-ring/50 focus-visible:elevation-focus flex min-h-12 w-full items-center justify-between rounded-full border-2 px-3 py-1.5 transition-[box-shadow,opacity] outline-none focus-visible:ring-2 active:opacity-80 md:hidden"
      >
        <span className="truncate pl-3 text-base">
          책 제목 또는 저자를 입력해주세요.
        </span>
        <span className="text-text-primary inline-flex size-9 shrink-0 items-center justify-center rounded-full">
          <Search className="size-4" aria-hidden="true" />
        </span>
      </Link>

      {/* Desktop: 기존 인라인 검색바 + 2단 드롭다운 */}
      <div className="hidden md:block">
        <SearchBar
          query={query}
          onChange={handleQueryChange}
          onSubmit={handleSubmit}
          onFocus={() => setOpen(true)}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
        />

        <NearbyLibraryToggle
          enabled={nearbyLibrary.enabled}
          onToggle={nearbyLibrary.toggle}
          geoStatus={nearbyLibrary.geoStatus}
          geoError={nearbyLibrary.geoError}
          onRefreshLocation={nearbyLibrary.refreshLocation}
          includeVariants={includeVariants}
          onToggleVariants={() => {
            setIncludeVariants((prev) => !prev);
            setPageIndex(0);
            setHoveredBook(null);
          }}
        />

        {shouldShowDropdown ? (
          <div
            className="fixed inset-0 z-40"
            aria-hidden="true"
            onPointerDown={() => setOpen(false)}
          />
        ) : null}

        <SearchDropdownPanel open={shouldShowDropdown}>
          {loading ? (
            <SearchDropdownSkeleton rows={PAGE_SIZE} />
          ) : hasResults ? (
            <>
              <span className="sr-only" role="status" aria-live="polite">
                검색 결과 {books.length}건
              </span>
              {/* Left / List, Pagination */}
              <div
                className={`flex w-full min-w-0 flex-col transition-opacity md:w-[55%] ${
                  isPlaceholderData ? "opacity-70" : ""
                }`}
              >
                <div className="flex-1 overflow-y-auto md:overflow-hidden md:pr-2">
                  <SearchResultList
                    results={visibleBooks}
                    activeBook={activeBook}
                    onHover={setHoveredBook}
                    onSelect={handleSelect}
                  />
                </div>

                <div className="flex items-center justify-center">
                  {totalPages > 1 && (
                    <div className="flex items-center gap-3">
                      <Button
                        type="button"
                        aria-label="이전 페이지"
                        className="cursor-pointer"
                        disabled={safePageIndex === 0}
                        onClick={() => setPageIndex(safePageIndex - 1)}
                      >
                        <ChevronLeft />
                      </Button>
                      <span className="typo-body-sm flex px-2">
                        {safePageIndex + 1} - {totalPages}
                      </span>
                      <Button
                        type="button"
                        aria-label="다음 페이지"
                        className="cursor-pointer"
                        disabled={safePageIndex === totalPages - 1}
                        onClick={() => setPageIndex(safePageIndex + 1)}
                      >
                        <ChevronRight />
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right / Preview */}
              <div className="hidden h-full w-[45%] md:block">
                <SearchResultPreview
                  book={activeBook}
                  nearbyLibraryEnabled={nearbyLibrary.enabled}
                  coords={nearbyLibrary.coords}
                  geoStatus={nearbyLibrary.geoStatus}
                  geoError={nearbyLibrary.geoError}
                />
              </div>
            </>
          ) : (
            <StateFallback
              variant="plain"
              tone={showErrorState ? "danger" : "default"}
              role={showErrorState ? "alert" : undefined}
              icon={showErrorState ? AlertCircle : SearchX}
              title={
                showErrorState
                  ? (error ?? "검색 중 오류가 발생했습니다.")
                  : "검색 결과가 없습니다."
              }
              description={
                showErrorState ? undefined : "다른 키워드로 다시 시도해보세요."
              }
              className="my-auto py-10"
            />
          )}
        </SearchDropdownPanel>
      </div>
    </div>
  );
}
