import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  deleteUserBook,
  updateUserBook,
} from "@/features/books/detail/api/userBookApi";
import { todayKST } from "@/features/books/detail/lib/bookDetailFormRules";
import type { UpdateUserBookPatch } from "@/features/books/detail/lib/types";
import { toLibraryErrorMessage } from "@/features/home/lib/librarySectionError";
import { useToast } from "@/hooks/useToast";
import type { BookStatus } from "@/shared/types/db";

type ReadingStatusAction = "completed" | "quit";

type StatusSnapshot = {
  status: BookStatus;
  start_date: string | null;
  end_date: string | null;
  current_page?: number | null;
};

type UpdateStatusParams = {
  userBookId: string;
  status: ReadingStatusAction;
  totalPageCount?: number | null;
  previousSnapshot?: StatusSnapshot;
};

export function useReadingQuickActions() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { errorToast } = useToast();

  const handleError = (error: unknown) => {
    errorToast(toLibraryErrorMessage(error));
  };

  const invalidateBookQueries = (userBookId: string) => {
    qc.invalidateQueries({ queryKey: ["userBooks"] });
    qc.invalidateQueries({ queryKey: ["libraryFolders"] });
    qc.invalidateQueries({
      queryKey: ["userBookDetail", userBookId],
    });
  };

  const { mutate: restoreStatus } = useMutation({
    mutationFn: async ({
      userBookId,
      patch,
    }: {
      userBookId: string;
      patch: UpdateUserBookPatch;
    }) => updateUserBook(userBookId, patch),
    onSuccess: (_data, variables) => {
      invalidateBookQueries(variables.userBookId);
    },
    onError: handleError,
  });

  const {
    mutate: updateStatus,
    variables: pendingVariables,
    isPending: isUpdatingStatus,
  } = useMutation({
    mutationFn: async ({
      userBookId,
      status,
      totalPageCount,
      previousSnapshot,
    }: UpdateStatusParams) => {
      const today = todayKST();
      const patch: UpdateUserBookPatch = {
        status,
        start_date: previousSnapshot?.start_date ?? today,
        end_date: previousSnapshot?.end_date ?? today,
      };
      if (
        status === "completed" &&
        totalPageCount !== undefined &&
        totalPageCount !== null &&
        totalPageCount > 0
      ) {
        patch.current_page = totalPageCount;
      }
      return updateUserBook(userBookId, patch);
    },
    onSuccess: (_data, variables) => {
      invalidateBookQueries(variables.userBookId);

      const createRestoreHandler = (snapshot: StatusSnapshot) => () => {
        const restorePatch: UpdateUserBookPatch = {
          status: snapshot.status,
          start_date: snapshot.start_date,
          end_date: snapshot.end_date,
        };
        if ("current_page" in snapshot) {
          restorePatch.current_page = snapshot.current_page;
        }
        restoreStatus({
          userBookId: variables.userBookId,
          patch: restorePatch,
        });
      };

      if (variables.status === "completed") {
        toast("완독 · 여권에 스탬프가 찍혔습니다", {
          duration: 5000,
          action: {
            label: "여권 보기",
            onClick: () =>
              navigate(`/stats?tab=passport&stamp=${variables.userBookId}`),
          },
          ...(variables.previousSnapshot
            ? {
                cancel: {
                  label: "되돌리기",
                  onClick: createRestoreHandler(variables.previousSnapshot),
                },
              }
            : {}),
        });
        return;
      }

      if (variables.previousSnapshot) {
        toast("중단으로 변경했습니다", {
          duration: 5000,
          action: {
            label: "되돌리기",
            onClick: createRestoreHandler(variables.previousSnapshot),
          },
        });
      }
    },
    onError: handleError,
  });

  const {
    mutate: removeBook,
    variables: deletingBookId,
    isPending: isDeleting,
  } = useMutation({
    mutationFn: async (userBookId: string) => deleteUserBook(userBookId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["userBooks"] });
      qc.invalidateQueries({ queryKey: ["libraryFolders"] });
    },
    onError: handleError,
  });

  return {
    updateStatus,
    pendingVariables,
    isUpdatingStatus,
    removeBook,
    deletingBookId,
    isDeleting,
  };
}
