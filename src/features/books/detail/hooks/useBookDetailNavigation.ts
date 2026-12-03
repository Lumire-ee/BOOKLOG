import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

const BOOK_ID_PARAM = "bookId";

export function useBookDetailNavigation() {
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedUserBookId = searchParams.get(BOOK_ID_PARAM);
  const isOpen = Boolean(selectedUserBookId);

  const openBook = useCallback(
    (userBookId: string) => {
      if (selectedUserBookId === userBookId) return;

      const nextParams = new URLSearchParams(searchParams);
      nextParams.set(BOOK_ID_PARAM, userBookId);
      setSearchParams(nextParams, {
        replace: isOpen,
        preventScrollReset: true,
      });
    },
    [isOpen, searchParams, selectedUserBookId, setSearchParams],
  );

  const closeBook = useCallback(() => {
    if (!selectedUserBookId) return;

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete(BOOK_ID_PARAM);
    setSearchParams(nextParams, {
      replace: true,
      preventScrollReset: true,
    });
  }, [searchParams, selectedUserBookId, setSearchParams]);

  return {
    isOpen,
    selectedUserBookId,
    openBook,
    closeBook,
  };
}
