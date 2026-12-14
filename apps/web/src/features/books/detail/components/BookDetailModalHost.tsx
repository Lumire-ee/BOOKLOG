import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ChevronsRight,
  Maximize2,
  Minimize2,
  Trash2,
  X,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteUserBook } from "@/features/books/detail/api/userBookApi";
import { toLibraryErrorMessage } from "@/features/home/lib/librarySectionError";
import { useBookDetail } from "@/hooks/useBookDetail";
import { useToast } from "@/hooks/useToast";
import { cn } from "@/lib/utils";
import {
  consumeProgrammaticCloseFlag,
  useBookDetailNavigation,
} from "../hooks/useBookDetailNavigation";
import BookDetailMobileHeader from "./BookDetailMobileHeader";
import BookDetailModalContent from "./BookDetailModalContent";

const HEADER_ACTION_BUTTON_CLASS =
  "text-text-secondary hover:bg-bg-surface-hover inline-flex size-9 cursor-pointer items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-40";

function shouldKeepSidePeekOpen(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      [
        "[data-sonner-toaster]",
        "[data-sonner-toast]",
        '[data-slot="select-content"]',
        '[data-slot="popover-content"]',
        '[data-slot="dialog-content"]',
        '[data-slot="dialog-overlay"]',
        '[role="listbox"]',
        '[data-card-trigger="true"]',
        '[data-row-trigger="true"]',
      ].join(", "),
    ),
  );
}

export default function BookDetailModalHost() {
  const { isOpen, selectedUserBookId, closeBook } = useBookDetailNavigation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [skipCloseAnimation, setSkipCloseAnimation] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(max-width: 639px)").matches
      : false,
  );
  const lastOutsideFocusRef = useRef<HTMLElement | null>(null);
  const dismissedByOutsideRef = useRef(false);
  const [lastRenderedBookId, setLastRenderedBookId] = useState<string | null>(
    selectedUserBookId,
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mq = window.matchMedia("(max-width: 639px)");
    const handleChange = () => setIsMobileViewport(mq.matches);
    handleChange();
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        !target.closest('[data-slot="dialog-content"]')
      ) {
        lastOutsideFocusRef.current = target;
      }
    };
    document.addEventListener("focusin", handleFocusIn, true);
    return () => document.removeEventListener("focusin", handleFocusIn, true);
  }, []);

  if (selectedUserBookId && selectedUserBookId !== lastRenderedBookId) {
    setLastRenderedBookId(selectedUserBookId);
  }
  if (isOpen && skipCloseAnimation) {
    setSkipCloseAnimation(false);
  }

  useEffect(() => {
    const handlePopState = () => {
      // 버튼 클릭(closeBook -> navigate(-1))이 아닌 iOS 스와이프/브라우저 뒤로가기인 경우
      // iOS 자체 전환과 side-peek-out 애니메이션이 이중 재생되지 않도록 닫힘 애니메이션 생략
      if (!consumeProgrammaticCloseFlag()) {
        setSkipCloseAnimation(true);
      }
    };
    window.addEventListener("popstate", handlePopState, true);
    return () => window.removeEventListener("popstate", handlePopState, true);
  }, []);

  const displayBookId = selectedUserBookId ?? lastRenderedBookId;

  const qc = useQueryClient();
  const { errorToast } = useToast();
  const { data: bookDetail } = useBookDetail(
    isOpen ? selectedUserBookId : null,
  );

  const canDelete = Boolean(isOpen && selectedUserBookId && bookDetail);
  const bookTitle = bookDetail?.book.title ?? "";

  const handleClose = (byOutside = false) => {
    dismissedByOutsideRef.current = byOutside;
    setIsDeleteDialogOpen(false);
    closeBook();
  };

  useEffect(() => {
    if (isOpen || !isExpanded) return;
    const timer = window.setTimeout(() => {
      setIsExpanded(false);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [isOpen, isExpanded]);

  const { mutate: removeBook, isPending: isDeleting } = useMutation({
    mutationFn: (userBookId: string) => deleteUserBook(userBookId),
    onSuccess: (_data, deletedUserBookId) => {
      qc.invalidateQueries({ queryKey: ["userBooks"] });
      qc.invalidateQueries({ queryKey: ["libraryFolders"] });
      qc.removeQueries({ queryKey: ["userBookDetail", deletedUserBookId] });
      handleClose();
    },
    onError: (error) => {
      errorToast(toLibraryErrorMessage(error));
    },
  });

  const handleOpenDeleteDialog = () => {
    if (!canDelete || isDeleting) return;
    setIsDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!selectedUserBookId || isDeleting) return;
    removeBook(selectedUserBookId);
  };

  return (
    <>
      <Dialog
        open={isOpen}
        modal={isMobileViewport}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            if (isDeleting || isDeleteDialogOpen) return;
            handleClose(dismissedByOutsideRef.current);
          } else {
            dismissedByOutsideRef.current = false;
          }
        }}
      >
        <DialogPrimitive.Portal data-slot="dialog-portal">
          {isOpen || !skipCloseAnimation ? (
            <DialogPrimitive.Content
              data-slot="dialog-content"
              onPointerDownOutside={(event) => {
                if (
                  isDeleting ||
                  isDeleteDialogOpen ||
                  shouldKeepSidePeekOpen(event.target)
                ) {
                  event.preventDefault();
                  return;
                }
                dismissedByOutsideRef.current = true;
              }}
              onInteractOutside={(event) => {
                if (
                  isDeleting ||
                  isDeleteDialogOpen ||
                  shouldKeepSidePeekOpen(event.target)
                ) {
                  event.preventDefault();
                  return;
                }
                dismissedByOutsideRef.current = true;
              }}
              onEscapeKeyDown={(event) => {
                if (isDeleting || isDeleteDialogOpen) {
                  event.preventDefault();
                  return;
                }
                dismissedByOutsideRef.current = false;
              }}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                if (!dismissedByOutsideRef.current) {
                  const trigger = lastOutsideFocusRef.current;
                  if (trigger && trigger.isConnected) {
                    requestAnimationFrame(() => {
                      if (trigger.isConnected) {
                        trigger.focus({ preventScroll: true });
                      }
                    });
                  }
                }
                dismissedByOutsideRef.current = false;
              }}
              className={cn(
                "bg-bg-elevated border-border-default fixed inset-y-0 right-0 left-0 z-50 flex h-dvh flex-col overflow-hidden outline-none sm:left-auto",
                "data-[state=closed]:animate-[side-peek-out_220ms_cubic-bezier(0.32,0.72,0,1)_both] data-[state=open]:animate-[side-peek-in_300ms_cubic-bezier(0.32,0.72,0,1)_both]",
                "transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
                isExpanded
                  ? "w-full sm:w-full sm:border-l-0"
                  : "sm:elevation-float w-full sm:w-[500px] sm:border-l md:w-[580px] lg:w-[640px] xl:w-[680px]",
              )}
            >
              <DialogTitle className="sr-only">책 상세 정보</DialogTitle>
              <DialogDescription className="sr-only">
                선택한 책의 상태와 메모를 확인하거나 수정합니다.
              </DialogDescription>

              {/* PC 상단 고정 액션 바 */}
              <div className="border-divider hidden h-12 shrink-0 items-center justify-between gap-2 border-b px-4 sm:flex">
                <button
                  type="button"
                  data-slot="dialog-collapse"
                  onClick={() => {
                    if (!isDeleting) handleClose();
                  }}
                  disabled={isDeleting}
                  aria-label="사이드바 닫기"
                  title="사이드바 닫기"
                  className={cn(
                    HEADER_ACTION_BUTTON_CLASS,
                    "hover:text-text-primary",
                  )}
                >
                  <ChevronsRight className="size-4" aria-hidden="true" />
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-slot="dialog-delete"
                    onClick={handleOpenDeleteDialog}
                    disabled={!canDelete || isDeleting}
                    aria-label="도서 삭제"
                    title="도서 삭제"
                    className={cn(
                      HEADER_ACTION_BUTTON_CLASS,
                      "hover:text-accent-red",
                    )}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    data-slot="dialog-expand"
                    onClick={() => setIsExpanded((prev) => !prev)}
                    aria-label={
                      isExpanded ? "사이드바로 보기" : "전체화면으로 보기"
                    }
                    title={isExpanded ? "사이드바로 보기" : "전체화면으로 보기"}
                    className={cn(
                      HEADER_ACTION_BUTTON_CLASS,
                      "hover:text-text-primary",
                    )}
                  >
                    {isExpanded ? (
                      <Minimize2 className="size-4" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="size-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-slot="dialog-close"
                    onClick={() => {
                      if (!isDeleting) handleClose();
                    }}
                    disabled={isDeleting}
                    aria-label="닫기"
                    title="닫기"
                    className={cn(
                      HEADER_ACTION_BUTTON_CLASS,
                      "hover:text-text-primary",
                    )}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <BookDetailMobileHeader
                onBack={() => {
                  if (!isDeleting) handleClose();
                }}
                onDelete={canDelete ? handleOpenDeleteDialog : undefined}
                isDeleting={isDeleting}
                className="sm:hidden"
              />

              <div
                className={cn(
                  "mx-auto flex w-full max-w-lg min-w-0 flex-1 [scrollbar-width:none] flex-col overflow-x-hidden overflow-y-auto overscroll-contain pt-4 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 sm:py-5 [&::-webkit-scrollbar]:hidden",
                  isExpanded
                    ? "sm:mx-auto sm:max-w-3xl sm:px-8 sm:py-8"
                    : "sm:mx-0 sm:max-w-none",
                )}
              >
                {displayBookId ? (
                  <BookDetailModalContent
                    userBookId={displayBookId}
                    isExpanded={isExpanded}
                  />
                ) : null}
              </div>
            </DialogPrimitive.Content>
          ) : null}
        </DialogPrimitive.Portal>
      </Dialog>

      <Dialog
        open={isDeleteDialogOpen}
        onOpenChange={(nextOpen) => {
          if (isDeleting) return;
          setIsDeleteDialogOpen(nextOpen);
        }}
      >
        <DialogContent
          className="bg-bg-elevated"
          showCloseButton={!isDeleting}
          onEscapeKeyDown={(event) => {
            if (isDeleting) {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(event) => {
            if (isDeleting) {
              event.preventDefault();
            }
          }}
          onInteractOutside={(event) => {
            if (isDeleting) {
              event.preventDefault();
            }
          }}
        >
          <DialogHeader className="items-center text-center sm:text-center">
            <AlertTriangle
              aria-hidden="true"
              className="text-accent-red/80 mb-1 size-9"
            />
            <DialogTitle>도서를 삭제할까요?</DialogTitle>
            <div className="mb-3 flex max-w-full items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="bg-accent-indigo h-4 w-0.5 shrink-0 rounded-full"
              />
              <span className="text-text-primary block truncate font-semibold">
                {bookTitle}
              </span>
            </div>
            <DialogDescription>
              목록에서 삭제하면 기록하신 독서 활동 데이터가 함께 삭제되며,
              <br />
              다시 복구하실 수 없습니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-center sm:justify-center">
            <Button
              type="button"
              variant="dialogCancel"
              disabled={isDeleting}
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              취소
            </Button>
            <Button
              type="button"
              variant="dialogDanger"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              삭제
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
