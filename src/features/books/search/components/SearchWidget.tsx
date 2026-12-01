import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { searchCombinedBooks } from "../api/searchCombinedBooks";
import type { SearchBook } from "../lib/types";
import SearchBar from "./SearchBar";
import SearchDropdownSkeleton from "./SearchDropdownSkeleton";
import SearchDropdownPanel from "./SearchDropdownPanel";
import SearchResultList from "./SearchResultList";
import SearchResultPreview from "./SearchResultPreview";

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
      className={className ?? "relative w-full max-w-full min-w-[300px]"}
    >
      <SearchBar
        query={query}
        onChange={setQuery}
        onSubmit={handleSubmit}
        onFocus={() => setOpen(true)}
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
            <div className="hidden w-[45%] md:block">
              <SearchResultPreview book={activeBook} />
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
  );
}
