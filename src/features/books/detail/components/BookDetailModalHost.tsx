import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBookDetailNavigation } from "../hooks/useBookDetailNavigation";
import BookDetailMobileHeader from "./BookDetailMobileHeader";
import BookDetailModalContent from "./BookDetailModalContent";

export default function BookDetailModalHost() {
  const { isOpen, selectedUserBookId, closeBook } = useBookDetailNavigation();

  if (!isOpen) return null;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeBook();
      }}
    >
      <DialogContent className="bg-bg-elevated inset-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto overscroll-contain rounded-none border-0 p-0 sm:inset-auto sm:top-[50%] sm:left-[50%] sm:grid sm:h-auto sm:w-full sm:max-w-[420px] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:gap-4 sm:overflow-visible sm:rounded-xl sm:border sm:p-6 md:max-w-[560px] lg:max-w-[640px] [&>[data-slot=dialog-close]]:hidden sm:[&>[data-slot=dialog-close]]:inline-flex">
        <DialogTitle className="sr-only">책 상세 정보</DialogTitle>
        <DialogDescription className="sr-only">
          선택한 책의 상태와 메모를 확인하거나 수정합니다.
        </DialogDescription>

        <BookDetailMobileHeader onBack={closeBook} className="sm:hidden" />

        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pt-4 pb-5 sm:mx-0 sm:max-w-none sm:p-0">
          {selectedUserBookId ? (
            <BookDetailModalContent userBookId={selectedUserBookId} />
          ) : (
            <p className="typo-label-sm text-text-secondary">
              선택된 책이 없습니다.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
