import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import type { SearchBook } from "@/features/books/search/lib/types";
import { registerBook } from "@/features/books/search/lib/registerBook";
import { isGuestBookLimitError } from "@/features/guest/lib/guestStorage";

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
  ): Promise<string | null> {
    const { duration = 4000, onOpenDetail } = options;

    try {
      const { userBookId, isNew } = await registerBook(book, {
        onMetadataEnriched: (enriched) => {
          if (enriched.updated) {
            void queryClient.invalidateQueries({ queryKey: ["userBooks"] });
            void queryClient.invalidateQueries({
              queryKey: ["userBookDetail", userBookId],
            });
          }
        },
      });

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
    } catch (error) {
      if (isGuestBookLimitError(error)) {
        const toastId = toast.info(
          `로그인 없이 최대 ${error.limit}권까지 등록할 수 있어요.`,
          {
            description:
              "로그인하면 체험 기록을 그대로 이어서 무제한 저장할 수 있어요.",
            duration: 6000,
            action: {
              label: "로그인하기",
              onClick: () => {
                toast.dismiss(toastId);
                if (typeof window !== "undefined") {
                  window.location.assign("/login");
                }
              },
            },
          },
        );
        return null;
      }
      throw error;
    }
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
