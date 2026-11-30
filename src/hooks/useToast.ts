import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import type { SearchBook } from "@/features/books/search/lib/types";
import { registerBook } from "@/features/books/search/lib/registerBook";

type RegisterToastOptions = {
  duration?: number;
  onOpenDetail?: (userBookId: string) => void;
};

export function useToast() {
  const queryClient = useQueryClient();

  // 책 등록 + Toast
  async function registerBookToast(
    book: SearchBook,
    options: RegisterToastOptions = {},
  ): Promise<string> {
    const { duration = 4000, onOpenDetail } = options;
    const { userBookId, isNew } = await registerBook(book);

    if (isNew) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["userBooks"] }),
        queryClient.invalidateQueries({ queryKey: ["libraryFolders"] }),
      ]);
    }

    const message = isNew ? "책이 추가되었습니다." : "이미 등록된 책입니다.";

    const toastId = toast.success(message, {
      duration: duration,
      action: onOpenDetail
        ? {
            label: "상세보기",
            onClick: () => {
              onOpenDetail(userBookId);
              toast.dismiss(toastId);
            },
          }
        : undefined,
    });

    return userBookId;
  }

  // 에러 toast
  function errorToast(message: string) {
    toast.error(message, {
      duration: 4000,
    });
  }

  function bookSaveSuccessToast() {
    toast.success("저장되었습니다.", {
      duration: 4000,
    });
  }

  return {
    registerBookToast,
    bookSaveSuccessToast,
    errorToast,
  };
}
