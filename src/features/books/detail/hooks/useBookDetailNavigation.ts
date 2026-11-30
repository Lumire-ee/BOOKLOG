import { useCallback } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";

const BOOK_ID_PARAM = "bookId";

type BookDetailNavigationState = {
  modalOpenedInApp?: boolean;
} | null;

export function useBookDetailNavigation() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const selectedUserBookId = searchParams.get(BOOK_ID_PARAM);
  const isOpen = Boolean(selectedUserBookId);

  const openBook = useCallback(
    (userBookId: string) => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set(BOOK_ID_PARAM, userBookId);
      setSearchParams(nextParams, {
        state: { modalOpenedInApp: true },
      });
    },
    [searchParams, setSearchParams],
  );

  const closeBook = useCallback(() => {
    if (!selectedUserBookId) return;

    const navigationState = location.state as BookDetailNavigationState;
    if (navigationState?.modalOpenedInApp) {
      navigate(-1);
      return;
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete(BOOK_ID_PARAM);
    setSearchParams(nextParams, { replace: true });
  }, [location.state, navigate, searchParams, selectedUserBookId, setSearchParams]);

  return {
    isOpen,
    selectedUserBookId,
    openBook,
    closeBook,
  };
}
