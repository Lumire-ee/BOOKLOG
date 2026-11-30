import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import type { UserBookWithInfo } from "@/shared/types/db";
import type {
  EditableUserBookFields,
  UpdateUserBookPatch,
} from "@/features/books/detail/lib/types";
import { useBookDetailForm } from "@/features/books/detail/hooks/useBookDetailForm";
import { useBookDetailDateFields } from "@/features/books/detail/hooks/useBookDetailDateFields";
import { useUpdateUserBook } from "@/features/books/detail/hooks/useUpdateUserBook";
import {
  applyStatusChange,
  buildUpdateUserBookPatch,
  calculateProgressValue,
  createInitialForm,
} from "@/features/books/detail/lib/bookDetailFormRules";
import BookDetailDateSection from "./BookDetailDateSection";
import BookDetailNotesSection from "./BookDetailNotesSection";
import BookDetailPageSection from "./BookDetailPageSection";
import BookDetailRatingSection from "./BookDetailRatingSection";
import BookDetailStatusSection from "./BookDetailStatusSection";

const AUTOSAVE_DEBOUNCE_MS = 700;

type Props = {
  userBookId: string;
  data: UserBookWithInfo;
};

export default function BookDetailForm({ userBookId, data }: Props) {
  const {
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
    onRatingToggle,
    onStartDateChange,
    onEndDateChange,
    onNotesChange,
    restoreStatusSnapshot,
  } = useBookDetailForm({ data });

  const { mutate } = useUpdateUserBook(userBookId, { silent: true });

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDispatchedKeyRef = useRef<string>("");
  const latestPendingRef = useRef<{
    patch: UpdateUserBookPatch;
    canSave: boolean;
  }>({ patch: {}, canSave: false });
  const mutateRef = useRef(mutate);

  useEffect(() => {
    mutateRef.current = mutate;
  }, [mutate]);

  const clearPendingTimer = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const dispatchPatch = useCallback(
    (nextPatch: UpdateUserBookPatch) => {
      if (Object.keys(nextPatch).length === 0) return;
      const key = JSON.stringify(nextPatch);
      if (lastDispatchedKeyRef.current === key) return;
      lastDispatchedKeyRef.current = key;
      mutateRef.current(nextPatch, {
        onError: () => {
          lastDispatchedKeyRef.current = "";
        },
      });
    },
    [],
  );

  // 최신 pending 상태 추적 및 타이핑 필드(페이지·메모) 디바운스 자동저장
  useEffect(() => {
    const canSave = isDirty && !pageCountError;
    latestPendingRef.current = { patch, canSave };

    if (!canSave) {
      clearPendingTimer();
      if (!isDirty) {
        lastDispatchedKeyRef.current = "";
      }
      return;
    }

    const patchKey = JSON.stringify(patch);
    if (lastDispatchedKeyRef.current === patchKey) {
      clearPendingTimer();
      return;
    }

    clearPendingTimer();
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      dispatchPatch(patch);
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => {
      clearPendingTimer();
    };
  }, [clearPendingTimer, dispatchPatch, isDirty, pageCountError, patch]);

  // 모달 언마운트(닫기) 시 대기 중인 변경사항 즉시 전송(flush)
  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      const { patch: pendingPatch, canSave } = latestPendingRef.current;
      if (canSave && Object.keys(pendingPatch).length > 0) {
        const key = JSON.stringify(pendingPatch);
        if (lastDispatchedKeyRef.current !== key) {
          lastDispatchedKeyRef.current = key;
          mutateRef.current(pendingPatch);
        }
      }
    };
  }, []);

  const flushNow = useCallback(() => {
    clearPendingTimer();
    const { patch: pendingPatch, canSave } = latestPendingRef.current;
    if (canSave && Object.keys(pendingPatch).length > 0) {
      dispatchPatch(pendingPatch);
    }
  }, [clearPendingTimer, dispatchPatch]);

  // 클릭 확정형 필드: 즉시 저장 + 완독/중단 시 원클릭 되돌리기(Undo) 토스트
  const handleStatusChange = useCallback(
    (nextStatus: EditableUserBookFields["status"]) => {
      const prevSnapshot = {
        status: form.status,
        start_date: form.start_date,
        end_date: form.end_date,
      };
      const nextForm = applyStatusChange(form, nextStatus);
      onStatusChange(nextStatus);

      clearPendingTimer();
      const nextPatch = buildUpdateUserBookPatch(
        nextForm,
        createInitialForm(data),
      );
      dispatchPatch(nextPatch);

      if (
        (nextStatus === "completed" || nextStatus === "quit") &&
        prevSnapshot.status !== nextStatus
      ) {
        const label =
          nextStatus === "completed"
            ? "완독으로 변경했습니다"
            : "중단으로 변경했습니다";

        toast(label, {
          duration: 5000,
          action: {
            label: "되돌리기",
            onClick: () => {
              restoreStatusSnapshot(prevSnapshot);
              lastDispatchedKeyRef.current = "";
              mutateRef.current({
                status: prevSnapshot.status,
                start_date: prevSnapshot.start_date,
                end_date: prevSnapshot.end_date,
              });
            },
          },
        });
      }
    },
    [
      clearPendingTimer,
      data,
      dispatchPatch,
      form,
      onStatusChange,
      restoreStatusSnapshot,
    ],
  );

  const handleRatingToggle = useCallback(
    (value: number) => {
      const nextForm: EditableUserBookFields = {
        ...form,
        rating: form.rating === value ? null : value,
      };
      onRatingToggle(value);
      clearPendingTimer();
      dispatchPatch(buildUpdateUserBookPatch(nextForm, createInitialForm(data)));
    },
    [clearPendingTimer, data, dispatchPatch, form, onRatingToggle],
  );

  const handleStartDateChange = useCallback(
    (value: string) => {
      const nextForm: EditableUserBookFields = {
        ...form,
        start_date: value.trim() === "" ? null : value,
      };
      onStartDateChange(value);
      clearPendingTimer();
      dispatchPatch(buildUpdateUserBookPatch(nextForm, createInitialForm(data)));
    },
    [clearPendingTimer, data, dispatchPatch, form, onStartDateChange],
  );

  const handleEndDateChange = useCallback(
    (value: string) => {
      const nextForm: EditableUserBookFields = {
        ...form,
        end_date: value.trim() === "" ? null : value,
      };
      onEndDateChange(value);
      clearPendingTimer();
      dispatchPatch(buildUpdateUserBookPatch(nextForm, createInitialForm(data)));
    },
    [clearPendingTimer, data, dispatchPatch, form, onEndDateChange],
  );

  const handleCurrentPageBlur = useCallback(
    (text: string) => {
      onCurrentPageBlur(text);
      flushNow();
    },
    [flushNow, onCurrentPageBlur],
  );

  const handlePageCountBlur = useCallback(
    (text: string) => {
      onPageCountBlur(text);
      flushNow();
    },
    [flushNow, onPageCountBlur],
  );

  const progressValue = calculateProgressValue(
    form.current_page,
    totalPageCount,
  );
  const {
    startDate,
    endDate,
    isStartDateOpen,
    isEndDateOpen,
    setIsStartDateOpen,
    setIsEndDateOpen,
    isStartDateDisabled,
    isEndDateDisabled,
  } = useBookDetailDateFields({
    startDateText: form.start_date,
    endDateText: form.end_date,
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        flushNow();
      }}
      className="flex flex-1 flex-col space-y-3"
    >
      <BookDetailStatusSection
        status={form.status}
        onStatusChange={handleStatusChange}
      />

      <BookDetailPageSection
        currentPageText={currentPageText}
        pageCountText={pageCountText}
        pageCountError={pageCountError}
        progressValue={progressValue}
        onCurrentPageTextChange={onCurrentPageTextChange}
        onCurrentPageBlur={handleCurrentPageBlur}
        onPageCountTextChange={onPageCountTextChange}
        onPageCountBlur={handlePageCountBlur}
      />

      <BookDetailRatingSection
        rating={form.rating}
        onRatingToggle={handleRatingToggle}
      />

      <BookDetailDateSection
        startDate={startDate}
        endDate={endDate}
        isStartDateOpen={isStartDateOpen}
        isEndDateOpen={isEndDateOpen}
        setIsStartDateOpen={setIsStartDateOpen}
        setIsEndDateOpen={setIsEndDateOpen}
        isStartDateDisabled={isStartDateDisabled}
        isEndDateDisabled={isEndDateDisabled}
        onStartDateChange={handleStartDateChange}
        onEndDateChange={handleEndDateChange}
      />

      <BookDetailNotesSection
        notes={form.notes_md}
        onNotesChange={onNotesChange}
        onNotesBlur={flushNow}
      />
    </form>
  );
}
