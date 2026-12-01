import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { searchCombinedBooks } from "../api/searchCombinedBooks";
import type { SearchBook } from "../lib/types";
import SearchBar from "./SearchBar";
import SearchDropdownSkeleton from "./SearchDropdownSkeleton";
import SearchDropdownPanel from "./SearchDropdownPanel";
import SearchResultList from "./SearchResultList";
import SearchResultPreview from "./SearchResultPreview";
import NearbyLibraryToggle from "./NearbyLibraryToggle";
import { useNearbyLibraryPreference } from "../hooks/useNearbyLibraryPreference";

const PAGE_SIZE = 5;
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
  const [submittedQuery, setSubmittedQuery] = useState("");
  const includeVariants = false;
  const [open, setOpen] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [hoveredBook, setHoveredBook] = useState<SearchBook | null>(null);
  const nearbyLibrary = useNearbyLibraryPreference();

  const {
    data: books = [],
    isFetching,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: ["bookSearch", submittedQuery, includeVariants],
    queryFn: ({ signal }) =>
      searchCombinedBooks(submittedQuery, { includeVariants, signal }),
    enabled: Boolean(submittedQuery),
    staleTime: 60_000,
  });

  const loading = Boolean(submittedQuery) && isFetching;
  const error =
    hasSubmitted && !submittedQuery
      ? EMPTY_QUERY_ERROR
      : isError
        ? queryError instanceof Error
          ? queryError.message
          : "검색 중 오류가 발생했습니다."
        : undefined;

  const hasResults = Boolean(submittedQuery) && books.length > 0;
  const activeBook = hoveredBook ?? (hasResults ? books[0] : null);
  const isViewingSubmittedQuery = query.trim() === submittedQuery;
  const showErrorState =
    hasSubmitted &&
    isViewingSubmittedQuery &&
    !loading &&
    Boolean(error) &&
    !hasResults;
  const showEmptyState =
    hasSubmitted &&
    isViewingSubmittedQuery &&
    !loading &&
    !error &&
    !hasResults &&
    submittedQuery.length > 0;
  const shouldShowDropdown =
    open && (loading || hasResults || showErrorState || showEmptyState);

  const totalPages = Math.ceil(books.length / PAGE_SIZE);
  const visibleBooks = books.slice(
    pageIndex * PAGE_SIZE,
    (pageIndex + 1) * PAGE_SIZE,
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

  function handleSubmit() {
    const trimmedQuery = query.trim();
    const shouldRefetchSameQuery =
      Boolean(trimmedQuery) && trimmedQuery === submittedQuery && isError;

    setSubmittedQuery(trimmedQuery);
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
        className="border-accent-indigo/65 bg-bg-surface text-text-secondary flex min-h-12 w-full items-center justify-between rounded-full border-2 px-4 py-2 transition-colors active:opacity-80 md:hidden"
      >
        <span className="truncate text-base">
          책 제목 또는 저자를 입력해주세요.
        </span>
        <span className="bg-action-primary text-text-inverse inline-flex size-8 shrink-0 items-center justify-center rounded-full">
          <Search className="size-4" aria-hidden="true" />
        </span>
      </Link>

      {/* Desktop: 기존 인라인 검색바 + 2단 드롭다운 */}
      <div className="hidden md:block">
        <SearchBar
          query={query}
          onChange={setQuery}
          onSubmit={handleSubmit}
          onFocus={() => setOpen(true)}
        />

        <NearbyLibraryToggle
          enabled={nearbyLibrary.enabled}
          onToggle={nearbyLibrary.toggle}
          geoStatus={nearbyLibrary.geoStatus}
          geoError={nearbyLibrary.geoError}
          onRefreshLocation={nearbyLibrary.refreshLocation}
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
              {/* Left / List, Pagination */}
              <div className="flex w-full min-w-0 flex-col md:w-[55%]">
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
                        disabled={pageIndex === 0}
                        onClick={() => setPageIndex((p) => p - 1)}
                      >
                        <ChevronLeft />
                      </Button>
                      <span className="typo-body-sm flex px-2">
                        {pageIndex + 1} - {totalPages}
                      </span>
                      <Button
                        type="button"
                        aria-label="다음 페이지"
                        className="cursor-pointer"
                        disabled={pageIndex === totalPages - 1}
                        onClick={() => setPageIndex((p) => p + 1)}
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
            <div className="flex w-full items-center justify-center py-10">
              <p
                role={showErrorState ? "alert" : undefined}
                className="typo-label-md text-text-secondary text-center whitespace-pre-line"
              >
                {showErrorState
                  ? error
                  : "검색 결과가 없습니다.\n다른 키워드로 다시 시도해보세요."}
              </p>
            </div>
          )}
        </SearchDropdownPanel>
      </div>
    </div>
  );
}
