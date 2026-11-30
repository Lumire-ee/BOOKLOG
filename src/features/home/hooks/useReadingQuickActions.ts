import { useMutation, useQueryClient } from "@tanstack/react-query";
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
};

type UpdateStatusParams = {
  userBookId: string;
  status: ReadingStatusAction;
  previousSnapshot?: StatusSnapshot;
};

export function useReadingQuickActions() {
  const qc = useQueryClient();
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
      previousSnapshot,
    }: UpdateStatusParams) => {
      const today = todayKST();
      const patch: UpdateUserBookPatch = {
        status,
        start_date: previousSnapshot?.start_date ?? today,
        end_date: previousSnapshot?.end_date ?? today,
      };
      return updateUserBook(userBookId, patch);
    },
    onSuccess: (_data, variables) => {
      invalidateBookQueries(variables.userBookId);

      const label =
        variables.status === "completed"
          ? "완독으로 변경했습니다"
          : "중단으로 변경했습니다";

      if (variables.previousSnapshot) {
        const snapshot = variables.previousSnapshot;
        toast(label, {
          duration: 5000,
          action: {
            label: "되돌리기",
            onClick: () => {
              restoreStatus({
                userBookId: variables.userBookId,
                patch: {
                  status: snapshot.status,
                  start_date: snapshot.start_date,
                  end_date: snapshot.end_date,
                },
              });
            },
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
