import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateUserBook } from "@/features/books/detail/api/userBookApi";
import type { UpdateUserBookPatch } from "@/features/books/detail/lib/types";
import { useToast } from "@/hooks/useToast";
import { mapSupabaseErrorToKorean } from "@/shared/utils/mapSupabaseErrorToKorean";

type UseUpdateUserBookOptions = {
  silent?: boolean;
};

export function useUpdateUserBook(
  userBookId: string,
  options?: UseUpdateUserBookOptions,
) {
  const qc = useQueryClient();
  const { errorToast, bookSaveSuccessToast } = useToast();
  const silent = options?.silent ?? false;

  return useMutation({
    mutationFn: async (patch: UpdateUserBookPatch) =>
      updateUserBook(userBookId, patch),
    onSuccess: async (updatedBook) => {
      qc.setQueryData(["userBookDetail", userBookId], updatedBook);
      if (!silent) {
        bookSaveSuccessToast();
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["userBooks"] }),
        qc.invalidateQueries({ queryKey: ["libraryFolders"] }),
      ]);
    },
    onError: (error) => {
      errorToast(mapSupabaseErrorToKorean(error));
    },
  });
}
