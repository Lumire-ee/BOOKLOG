import type { FormEvent } from "react";
import {
  AtSign,
  Check,
  KeyRound,
  MailPlus,
  ShieldAlert,
  Trash2,
  UserPen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  BookDetailFormContent as FormContent,
  BookDetailFormLabel as FormLabel,
  BookDetailFormRow as FormRow,
} from "@/features/books/detail/components/BookDetailFormLayout";

type ProfileAccountSectionProps = {
  email: string;
  nickname: string;
  nicknameError: string | null;
  isNicknameDirty: boolean;
  isSubmittingNickname: boolean;
  shouldDeleteWithPassword: boolean;
  isSendingReset: boolean;
  onNicknameChange: (value: string) => void;
  onSaveNickname: () => Promise<void>;
  onSendPasswordReset: () => Promise<void>;
  onOpenDeleteConfirm: () => void;
};

export function ProfileAccountSection({
  email,
  nickname,
  nicknameError,
  isNicknameDirty,
  isSubmittingNickname,
  shouldDeleteWithPassword,
  isSendingReset,
  onNicknameChange,
  onSaveNickname,
  onSendPasswordReset,
  onOpenDeleteConfirm,
}: ProfileAccountSectionProps) {
  function handleNicknameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isNicknameDirty || isSubmittingNickname) return;
    void onSaveNickname();
  }

  return (
    <div className="space-y-4">
      <FormRow>
        <FormLabel
          htmlFor="profile-email"
          className="inline-flex items-center gap-1.5"
        >
          <AtSign className="size-3.5" />
          이메일
        </FormLabel>
        <FormContent>
          <Input
            id="profile-email"
            name="email"
            value={email}
            readOnly
            disabled
            variant="interactiveRow"
          />
        </FormContent>
      </FormRow>

      <form onSubmit={handleNicknameSubmit}>
        <FormRow className="items-center">
          <FormLabel
            htmlFor="profile-nickname"
            className="inline-flex items-center gap-1.5"
          >
            <UserPen className="size-3.5" />
            닉네임
          </FormLabel>
          <FormContent className="w-full flex-col items-start gap-2">
            <div className="bg-bg-surface hover:bg-bg-surface-hover flex w-full min-w-0 items-center rounded-md px-1.5 transition-colors focus-within:shadow-sm">
              <Input
                id="profile-nickname"
                name="nickname"
                value={nickname}
                onChange={(event) => onNicknameChange(event.target.value)}
                disabled={isSubmittingNickname}
                aria-invalid={Boolean(nicknameError)}
                aria-describedby={
                  nicknameError ? "profile-nickname-error" : undefined
                }
                className="h-10 min-w-0 flex-1 border-0 bg-transparent px-1.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
              {isNicknameDirty ? (
                <Button
                  type="submit"
                  size="icon-sm"
                  variant="iconGhost"
                  disabled={isSubmittingNickname}
                  aria-label="닉네임 변경 저장"
                  className="shrink-0 rounded-md"
                >
                  <Check className="size-4" />
                </Button>
              ) : null}
            </div>
            {nicknameError ? (
              <p
                id="profile-nickname-error"
                role="alert"
                className="typo-label-sm text-status-danger"
              >
                {nicknameError}
              </p>
            ) : null}
          </FormContent>
        </FormRow>
      </form>

      <Separator />

      {shouldDeleteWithPassword ? (
        <FormRow className="items-center">
          <FormLabel className="inline-flex items-center gap-1.5">
            <KeyRound className="size-3.5" />
            비밀번호
          </FormLabel>
          <FormContent className="flex-col items-start gap-2 px-1.5 py-1">
            <p className="typo-label-sm text-text-secondary">
              비밀번호 변경 후엔 보안을 위해 로그아웃됩니다.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void onSendPasswordReset()}
              disabled={isSendingReset}
              className="typo-label-sm h-8 gap-1.5 px-3"
            >
              <MailPlus className="size-3.5" />
              비밀번호 재설정 메일 보내기
            </Button>
          </FormContent>
        </FormRow>
      ) : null}

      <FormRow className="items-center">
        <FormLabel className="inline-flex items-center gap-1.5">
          <ShieldAlert className="size-3.5" />
          회원 탈퇴
        </FormLabel>
        <FormContent className="flex-col items-start gap-2 px-1.5 py-1">
          <p className="typo-label-sm text-status-danger break-keep">
            탈퇴하면 계정과 독서 데이터가 모두 삭제되며 복구할 수 없습니다.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onOpenDeleteConfirm}
            className="typo-label-sm hover:text-accent-red focus-visible:text-accent-red h-8 gap-1.5 px-3"
          >
            <Trash2 className="size-3.5" />
            회원 탈퇴
          </Button>
        </FormContent>
      </FormRow>
    </div>
  );
}
