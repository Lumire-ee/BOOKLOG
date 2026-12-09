import { useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

const BOOK_ID_PARAM = "bookId";
const MODAL_HISTORY_MARKER = "bookDetailModal";

let programmaticClosePending = false;

export function consumeProgrammaticCloseFlag(): boolean {
  const value = programmaticClosePending;
  programmaticClosePending = false;
  return value;
}

export function useBookDetailNavigation() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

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
        state: {
          ...(typeof location.state === "object" && location.state !== null
            ? (location.state as Record<string, unknown>)
            : {}),
          [MODAL_HISTORY_MARKER]: true,
        },
      });
    },
    [isOpen, location.state, searchParams, selectedUserBookId, setSearchParams],
  );

  const closeBook = useCallback(() => {
    if (!selectedUserBookId) return;

    programmaticClosePending = true;

    const hasModalHistoryEntry =
      typeof location.state === "object" &&
      location.state !== null &&
      (location.state as Record<string, unknown>)[MODAL_HISTORY_MARKER] ===
        true;

    if (hasModalHistoryEntry && window.history.length > 1) {
      navigate(-1);
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete(BOOK_ID_PARAM);
    setSearchParams(nextParams, {
      replace: true,
      preventScrollReset: true,
    });
  }, [
    location.state,
    navigate,
    searchParams,
    selectedUserBookId,
    setSearchParams,
  ]);

  return {
    isOpen,
    selectedUserBookId,
    openBook,
    closeBook,
  };
}
