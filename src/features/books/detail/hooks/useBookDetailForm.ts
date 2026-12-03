import { useCallback, useMemo, useState } from "react";
import type {
  EditableUserBookFields,
  UpdateUserBookPatch,
} from "@/features/books/detail/lib/types";
import type { UserBookWithInfo } from "@/shared/types/db";
import {
  applyCurrentPageChange,
  applyEndDateChange,
  applyStatusChange,
  buildUpdateUserBookPatch,
  createCurrentPageText,
  createInitialForm,
  createPageCountText,
  getTotalPageCount,
  toIntOrNull,
} from "@/features/books/detail/lib/bookDetailFormRules";

type UseBookDetailFormParams = {
  data: UserBookWithInfo;
};

type UseBookDetailFormResult = {
  form: EditableUserBookFields;
  currentPageText: string;
  pageCountText: string;
  pageCountError: string | null;
  totalPageCount: number | null;
  patch: UpdateUserBookPatch;
  isDirty: boolean;
  onStatusChange: (status: EditableUserBookFields["status"]) => void;
  onCurrentPageTextChange: (text: string) => void;
  onCurrentPageBlur: (text: string) => void;
  onPageCountTextChange: (text: string) => void;
  onPageCountBlur: (text: string) => void;
  validatePageCount: (
    nextPageCountText?: string,
    nextCurrentPageText?: string,
  ) => boolean;
  onRatingToggle: (value: number) => void;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onNotesChange: (value: string) => void;
  restoreStatusSnapshot: (snapshot: {
    status: EditableUserBookFields["status"];
    start_date: string | null;
    end_date: string | null;
    current_page: number | null;
  }) => void;
};

export function useBookDetailForm({
  data,
}: UseBookDetailFormParams): UseBookDetailFormResult {
  const initial = useMemo(() => createInitialForm(data), [data]);

  const [form, setForm] = useState<EditableUserBookFields>(initial);
  const [currentPageText, setCurrentPageText] = useState<string>(() =>
    createCurrentPageText(initial),
  );
  const [pageCountText, setPageCountText] = useState<string>(() =>
    createPageCountText(initial, data.book.page_count),
  );
  const [pageCountError, setPageCountError] = useState<string | null>(null);

  const [prevInitial, setPrevInitial] =
    useState<EditableUserBookFields>(initial);
  const [prevBookPageCount, setPrevBookPageCount] = useState<number | null>(
    data.book.page_count,
  );

  // React Query 재조회 시 사용자가 폼을 수정하지 않은 상태라면 최신 서버 데이터로 동기화
  if (prevInitial !== initial || prevBookPageCount !== data.book.page_count) {
    const wasClean =
      Object.keys(buildUpdateUserBookPatch(form, prevInitial)).length === 0 &&
      currentPageText === createCurrentPageText(prevInitial) &&
      pageCountText === createPageCountText(prevInitial, prevBookPageCount);

    setPrevInitial(initial);
    setPrevBookPageCount(data.book.page_count);

    if (wasClean) {
      setForm(initial);
      setCurrentPageText(createCurrentPageText(initial));
      setPageCountText(createPageCountText(initial, data.book.page_count));
      setPageCountError(null);
    }
  }

  const totalPageCount = useMemo(
    () => getTotalPageCount(form, data.book.page_count),
    [form, data.book.page_count],
  );

  const patch = useMemo(
    () => buildUpdateUserBookPatch(form, initial),
    [form, initial],
  );

  const isDirty = Object.keys(patch).length > 0;

  const getPageCountError = useCallback(
    (text: string, currentPageTextValue: string) => {
      const nextOverride = toIntOrNull(text);
      const nextTotalPageCount = nextOverride ?? data.book.page_count ?? null;
      const currentPage = toIntOrNull(currentPageTextValue);
      if (
        currentPage !== null &&
        nextTotalPageCount !== null &&
        nextTotalPageCount < currentPage
      ) {
        return "총 페이지는 읽은 페이지보다 크거나 같아야 합니다.";
      }
      return null;
    },
    [data.book.page_count],
  );

  const validatePageCount = useCallback(
    (nextPageCountText?: string, nextCurrentPageText?: string) => {
      const pageCountCandidate = nextPageCountText ?? pageCountText;
      const currentPageCandidate = nextCurrentPageText ?? currentPageText;
      const error = getPageCountError(pageCountCandidate, currentPageCandidate);
      setPageCountError(error);
      return error === null;
    },
    [currentPageText, getPageCountError, pageCountText],
  );

  const onStatusChange = useCallback(
    (status: EditableUserBookFields["status"]) => {
      setForm((prev) => {
        const nextTotalPageCount = getTotalPageCount(
          prev,
          data.book.page_count,
        );
        return applyStatusChange(prev, status, nextTotalPageCount);
      });

      if (
        status === "completed" &&
        totalPageCount !== null &&
        totalPageCount > 0
      ) {
        setCurrentPageText(String(totalPageCount));
        setPageCountError(null);
      }
    },
    [data.book.page_count, totalPageCount],
  );

  const onCurrentPageTextChange = useCallback(
    (text: string) => {
      if (!/^\d*$/.test(text)) return;
      setCurrentPageText(text);

      const error = getPageCountError(pageCountText, text);
      setPageCountError(error);
      if (error) {
        return;
      }

      const nextPage = toIntOrNull(text);
      const parsedPageCount = toIntOrNull(pageCountText);

      setForm((prev) => {
        const nextOverride =
          prev.page_count_override === null &&
          parsedPageCount === data.book.page_count
            ? null
            : parsedPageCount;
        const nextTotalPageCount = nextOverride ?? data.book.page_count ?? null;
        const base = { ...prev, page_count_override: nextOverride };

        return applyCurrentPageChange(base, nextPage, nextTotalPageCount);
      });
    },
    [data.book.page_count, getPageCountError, pageCountText],
  );

  const onCurrentPageBlur = useCallback(
    (text: string) => {
      validatePageCount(undefined, text);
    },
    [validatePageCount],
  );

  const onPageCountTextChange = useCallback(
    (text: string) => {
      if (!/^\d*$/.test(text)) return;
      setPageCountText(text);

      const error = getPageCountError(text, currentPageText);
      setPageCountError(error);
      if (error) {
        return;
      }

      const nextOverride = toIntOrNull(text);
      const nextTotalPageCount = nextOverride ?? data.book.page_count ?? null;
      const nextCurrentPage = toIntOrNull(currentPageText);

      setForm((prev) => {
        const base = { ...prev, page_count_override: nextOverride };

        return applyCurrentPageChange(
          base,
          nextCurrentPage,
          nextTotalPageCount,
        );
      });
    },
    [currentPageText, data.book.page_count, getPageCountError],
  );

  const onPageCountBlur = useCallback(
    (text: string) => {
      validatePageCount(text);
    },
    [validatePageCount],
  );

  const onRatingToggle = useCallback((value: number) => {
    setForm((prev) => ({
      ...prev,
      rating: prev.rating === value ? null : value,
    }));
  }, []);

  const onStartDateChange = useCallback((value: string) => {
    setForm((prev) => ({
      ...prev,
      start_date: value.trim() === "" ? null : value,
    }));
  }, []);

  const onEndDateChange = useCallback(
    (value: string) => {
      const nextEndDate = value.trim() === "" ? null : value;
      setForm((prev) => {
        const nextTotalPageCount = getTotalPageCount(
          prev,
          data.book.page_count,
        );
        return applyEndDateChange(prev, value, nextTotalPageCount);
      });

      if (
        nextEndDate &&
        form.status !== "quit" &&
        totalPageCount !== null &&
        totalPageCount > 0
      ) {
        setCurrentPageText(String(totalPageCount));
        setPageCountError(null);
      }
    },
    [data.book.page_count, form.status, totalPageCount],
  );

  const onNotesChange = useCallback((value: string) => {
    setForm((prev) => ({
      ...prev,
      notes_md: value,
    }));
  }, []);

  const restoreStatusSnapshot = useCallback(
    (snapshot: {
      status: EditableUserBookFields["status"];
      start_date: string | null;
      end_date: string | null;
      current_page: number | null;
    }) => {
      setForm((prev) => ({
        ...prev,
        status: snapshot.status,
        start_date: snapshot.start_date,
        end_date: snapshot.end_date,
        current_page: snapshot.current_page,
      }));
      setCurrentPageText(
        snapshot.current_page == 0 || snapshot.current_page === null
          ? ""
          : String(snapshot.current_page),
      );
      setPageCountError(null);
    },
    [],
  );

  return {
    form,
    currentPageText,
    pageCountText,
    pageCountError,
    totalPageCount,
    patch,
    isDirty,
    onStatusChange,
    onCurrentPageTextChange,
    onCurrentPageBlur,
    onPageCountTextChange,
    onPageCountBlur,
    validatePageCount,
    onRatingToggle,
    onStartDateChange,
    onEndDateChange,
    onNotesChange,
    restoreStatusSnapshot,
  };
}
