import { Check, EllipsisVertical, PlusSquare, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type PwaInstallGuideDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isIos: boolean;
};

export default function PwaInstallGuideDialog({
  open,
  onOpenChange,
  isIos,
}: PwaInstallGuideDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-bg-elevated max-w-sm rounded-2xl">
        <DialogHeader className="items-center text-center sm:text-center">
          <img
            src="/pwa-192x192.png"
            alt="BookLog 앱 아이콘"
            width={56}
            height={56}
            className="border-border-default mb-1 size-14 rounded-2xl border shadow-xs"
          />
          <DialogTitle>홈 화면에 BookLog 추가</DialogTitle>
          <DialogDescription>
            {isIos
              ? "Safari에서 홈 화면에 추가하면 주소창 없이 앱처럼 바로 실행할 수 있어요."
              : "홈 화면에 추가하면 별도 설치 없이 앱처럼 빠르게 실행할 수 있어요."}
          </DialogDescription>
        </DialogHeader>

        {isIos ? (
          <ol className="space-y-3 py-1 text-left">
            <li className="border-border-default bg-bg-surface flex items-start gap-3 rounded-xl border p-3">
              <span className="bg-accent-indigo/15 text-accent-indigo mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
                <Share className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="typo-label-sm text-text-primary font-semibold">
                  1. 하단 공유 버튼 탭
                </p>
                <p className="typo-caption text-text-secondary">
                  Safari 하단 툴바의 공유 아이콘을 눌러주세요.
                </p>
              </div>
            </li>

            <li className="border-border-default bg-bg-surface flex items-start gap-3 rounded-xl border p-3">
              <span className="bg-accent-indigo/15 text-accent-indigo mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
                <PlusSquare className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="typo-label-sm text-text-primary font-semibold">
                  2. &apos;홈 화면에 추가&apos; 선택
                </p>
                <p className="typo-caption text-text-secondary">
                  공유 메뉴를 아래로 내려 홈 화면에 추가를 탭하세요.
                </p>
              </div>
            </li>

            <li className="border-border-default bg-bg-surface flex items-start gap-3 rounded-xl border p-3">
              <span className="bg-accent-indigo/15 text-accent-indigo mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
                <Check className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="typo-label-sm text-text-primary font-semibold">
                  3. 우측 상단 &apos;추가&apos; 탭
                </p>
                <p className="typo-caption text-text-secondary">
                  홈 화면에 생성된 BookLog 아이콘으로 바로 실행하세요.
                </p>
              </div>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 py-1 text-left">
            <li className="border-border-default bg-bg-surface flex items-start gap-3 rounded-xl border p-3">
              <span className="bg-accent-indigo/15 text-accent-indigo mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
                <EllipsisVertical className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="typo-label-sm text-text-primary font-semibold">
                  1. 브라우저 메뉴 버튼 탭
                </p>
                <p className="typo-caption text-text-secondary">
                  Chrome 우측 상단의 더보기(⋮) 아이콘을 눌러주세요.
                </p>
              </div>
            </li>

            <li className="border-border-default bg-bg-surface flex items-start gap-3 rounded-xl border p-3">
              <span className="bg-accent-indigo/15 text-accent-indigo mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg">
                <PlusSquare className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="typo-label-sm text-text-primary font-semibold">
                  2. &apos;앱 설치&apos; 또는 &apos;홈 화면에 추가&apos; 선택
                </p>
                <p className="typo-caption text-text-secondary">
                  설치 확인을 누르면 홈 화면에 BookLog 앱이 추가됩니다.
                </p>
              </div>
            </li>
          </ol>
        )}

        <DialogFooter className="sm:justify-center">
          <Button
            type="button"
            className="w-full"
            onClick={() => onOpenChange(false)}
          >
            확인
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
