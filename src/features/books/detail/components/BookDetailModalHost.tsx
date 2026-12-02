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

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) closeBook();
      }}
    >
      <DialogContent className="bg-bg-elevated inset-0 flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-none border-0 p-0 sm:inset-auto sm:top-[50%] sm:left-[50%] sm:flex sm:h-auto sm:max-h-[90dvh] sm:w-full sm:max-w-[420px] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:flex-col sm:gap-4 sm:overflow-x-hidden sm:overflow-y-auto sm:rounded-xl sm:border sm:p-6 md:max-w-[560px] lg:max-w-[640px] [&>[data-slot=dialog-close]]:hidden sm:[&>[data-slot=dialog-close]]:inline-flex">
        <DialogTitle className="sr-only">책 상세 정보</DialogTitle>
        <DialogDescription className="sr-only">
          선택한 책의 상태와 메모를 확인하거나 수정합니다.
        </DialogDescription>

        <BookDetailMobileHeader onBack={closeBook} className="sm:hidden" />

        <div className="mx-auto flex w-full min-w-0 max-w-lg flex-1 flex-col pt-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:mx-0 sm:max-w-none sm:p-0">
          {isOpen && selectedUserBookId ? (
            <BookDetailModalContent userBookId={selectedUserBookId} />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
