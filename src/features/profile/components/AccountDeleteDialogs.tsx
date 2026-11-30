import type { FormEvent } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AccountDeleteDialogsProps = {
  email: string;
  isDeleteConfirmOpen: boolean;
  isReauthRequiredOpen: boolean;
  shouldDeleteWithPassword: boolean;
  deletePassword: string;
  deleteError: string | null;
  canSubmitDelete: boolean;
  isDeleting: boolean;
  isRedirectingForOAuth: boolean;
  reauthWindowMinutes: number;
  oauthProviderLabel: string;
  onDeleteConfirmOpenChange: (open: boolean) => void;
  onReauthRequiredOpenChange: (open: boolean) => void;
  onDeletePasswordChange: (value: string) => void;
  onConfirmDelete: () => Promise<void>;
  onStartOAuthReauth: () => Promise<void>;
};

export function AccountDeleteDialogs({
  email,
  isDeleteConfirmOpen,
  isReauthRequiredOpen,
  shouldDeleteWithPassword,
  deletePassword,
  deleteError,
  canSubmitDelete,
  isDeleting,
  isRedirectingForOAuth,
  reauthWindowMinutes,
  oauthProviderLabel,
  onDeleteConfirmOpenChange,
  onReauthRequiredOpenChange,
  onDeletePasswordChange,
  onConfirmDelete,
  onStartOAuthReauth,
}: AccountDeleteDialogsProps) {
  function handleDeleteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmitDelete || isDeleting || isRedirectingForOAuth) return;
    void onConfirmDelete();
  }

  return (
    <>
      <Dialog
        open={isDeleteConfirmOpen}
        onOpenChange={onDeleteConfirmOpenChange}
      >
        <DialogContent className="bg-bg-elevated">
          <DialogHeader className="items-center text-center sm:text-center">
            <AlertTriangle
              aria-hidden="true"
              className="text-accent-red/80 mb-1 size-9"
            />
            <DialogTitle>계정을 삭제할까요?</DialogTitle>
            <div className="mb-3 flex items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="bg-accent-indigo h-4 w-0.5 shrink-0 rounded-full"
              />
              <span className="text-text-primary block truncate font-semibold">
                {email}
              </span>
            </div>
            <DialogDescription>
              탈퇴 시 계정과 기록된 독서 데이터가 영구 삭제되며,
              <br />
              삭제 후에는 다시 복구할 수 없습니다.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDeleteSubmit} className="space-y-4">
            <div className="space-y-3">
              {shouldDeleteWithPassword ? (
                <div className="space-y-2">
                  <Label
                    htmlFor="delete-account-password"
                    className="typo-label-sm text-text-secondary"
                  >
                    본인 확인을 위해 비밀번호를 입력해 주세요.
                  </Label>
                  <Input
                    id="delete-account-password"
                    name="deleteAccountPassword"
                    type="password"
                    variant="interactiveRow"
                    autoComplete="current-password"
                    aria-invalid={Boolean(deleteError)}
                    aria-describedby={
                      deleteError ? "delete-account-error" : undefined
                    }
                    value={deletePassword}
                    placeholder="비밀번호 입력"
                    onChange={(event) =>
                      onDeletePasswordChange(event.target.value)
                    }
                    disabled={isDeleting}
                  />
                </div>
              ) : null}

              {deleteError ? (
                <p
                  id="delete-account-error"
                  role="alert"
                  className="typo-label-sm text-status-danger text-center"
                >
                  {deleteError}
                </p>
              ) : null}
            </div>

            <DialogFooter className="flex-row justify-center sm:justify-center">
              <Button
                type="button"
                variant="dialogCancel"
                disabled={isDeleting}
                onClick={() => onDeleteConfirmOpenChange(false)}
              >
                취소
              </Button>
              <Button
                type="submit"
                variant="dialogDanger"
                disabled={
                  !canSubmitDelete || isDeleting || isRedirectingForOAuth
                }
              >
                {isDeleting ? "삭제 중..." : "삭제"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={isReauthRequiredOpen}
        onOpenChange={onReauthRequiredOpenChange}
      >
        <DialogContent className="bg-bg-elevated sm:max-w-md">
          <DialogHeader className="items-center text-center sm:text-center">
            <AlertTriangle
              aria-hidden="true"
              className="text-accent-red/80 mb-1 size-9"
            />
            <DialogTitle>재인증이 필요합니다</DialogTitle>
            <DialogDescription>
              보안을 위해 최근 {reauthWindowMinutes}분 내 본인 확인이
              필요합니다.
              <br />
              계속하면 {oauthProviderLabel} 인증 페이지로 이동합니다.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-center sm:justify-center">
            <Button
              type="button"
              variant="dialogCancel"
              onClick={() => onReauthRequiredOpenChange(false)}
              disabled={isRedirectingForOAuth}
            >
              취소
            </Button>
            <Button
              type="button"
              variant="dialogDanger"
              onClick={() => void onStartOAuthReauth()}
              disabled={isRedirectingForOAuth}
            >
              {isRedirectingForOAuth
                ? "인증 페이지로 이동 중..."
                : "인증 페이지로 이동"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
