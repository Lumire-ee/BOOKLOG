import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Logout,
  reauthenticateWithPassword,
  requestPasswordReset,
  signInWithOAuthForReauth,
} from "@/features/auth/api/authApi";
import { mapAuthErrorToKorean } from "@/features/auth/lib/mapAuthErrorToKorean";
import {
  DeleteMyAccountError,
  deleteMyAccount,
  upsertProfileNickname,
} from "@/features/profile/api/profileApi";
import { AccountDeleteDialogs } from "@/features/profile/components/AccountDeleteDialogs";
import { ProfileAccountSection } from "@/features/profile/components/ProfileAccountSection";
import {
  ACCOUNT_DELETE_REAUTH_WINDOW_MS,
  clearAccountDeletePending,
  getFreshAccountDeletePending,
  isRecentSignIn,
  pruneExpiredAccountDeletePending,
  setAccountDeletePending,
} from "@/features/profile/lib/accountDeletion";
import {
  getPrimaryOAuthProvider,
  getUserEmail,
  isEmailPasswordUser,
} from "@/features/profile/lib/avatar";
import {
  nicknameRules,
  normalizeNickname,
} from "@/features/profile/lib/validation";
import { useToast } from "@/hooks/useToast";

type EditProfileModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: User;
  currentNickname: string;
  onSaved?: (nickname: string) => void;
};

function mapDeleteAccountError(error: unknown) {
  if (error instanceof DeleteMyAccountError) {
    if (error.code === "reauthentication_needed") {
      return "보안을 위해 다시 인증 후 탈퇴를 진행해 주세요.";
    }
    return error.message;
  }

  return "회원 탈퇴에 실패했습니다. 잠시 후 다시 시도해 주세요.";
}

export default function EditProfileModal({
  open,
  onOpenChange,
  user,
  currentNickname,
  onSaved,
}: EditProfileModalProps) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { errorToast } = useToast();

  const [nickname, setNickname] = useState(currentNickname);
  const [prevCurrentNickname, setPrevCurrentNickname] =
    useState(currentNickname);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isReauthRequiredOpen, setIsReauthRequiredOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRedirectingForOAuth, setIsRedirectingForOAuth] = useState(false);

  // OAuth 재인증 복귀 등으로 currentNickname이 뒤늦게 로드될 때
  // 사용자가 아직 입력값을 수정하지 않았다면 최신 닉네임과 동기화
  if (currentNickname !== prevCurrentNickname) {
    setPrevCurrentNickname(currentNickname);
    if (
      normalizeNickname(nickname) === normalizeNickname(prevCurrentNickname)
    ) {
      setNickname(currentNickname);
    }
  }

  const email = getUserEmail(user);
  const canResetPassword = isEmailPasswordUser(user) && email.length > 0;
  const oauthProvider = getPrimaryOAuthProvider(user);
  const oauthProviderLabel =
    oauthProvider === "google"
      ? "Google"
      : oauthProvider === "kakao"
        ? "Kakao"
        : "OAuth";
  const shouldDeleteWithPassword = canResetPassword && !oauthProvider;
  const hasRecentReauth = isRecentSignIn(user.last_sign_in_at);
  const isNicknameDirty =
    normalizeNickname(nickname) !== normalizeNickname(currentNickname);
  const reauthWindowMinutes = Math.floor(
    ACCOUNT_DELETE_REAUTH_WINDOW_MS / (60 * 1000),
  );

  useEffect(() => {
    if (!open) return;
    pruneExpiredAccountDeletePending(oauthProvider);
  }, [open, oauthProvider]);

  const canSubmitDelete = useMemo(() => {
    if (shouldDeleteWithPassword) {
      return deletePassword.trim().length > 0;
    }

    if (!oauthProvider) return false;

    return true;
  }, [deletePassword, oauthProvider, shouldDeleteWithPassword]);

  const shouldResumeDeleteConfirm = Boolean(
    open && getFreshAccountDeletePending(oauthProvider),
  );
  const isAlertOpen =
    open && (isDeleteConfirmOpen || shouldResumeDeleteConfirm);

  async function handleSaveNickname() {
    const message = nicknameRules(nickname);
    if (message) {
      setError(message);
      return;
    }

    const normalized = normalizeNickname(nickname);
    setIsSubmitting(true);
    const { error: upsertError } = await upsertProfileNickname(
      user.id,
      normalized,
    );
    setIsSubmitting(false);

    if (upsertError) {
      setError("닉네임을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    toast.success("닉네임이 변경되었습니다.");
    qc.invalidateQueries({ queryKey: ["profileNickname", user.id] });
    onSaved?.(normalized);
    onOpenChange(false);
  }

  async function handleSendPasswordReset() {
    if (!email) return;

    setIsSendingReset(true);
    const { error: resetError } = await requestPasswordReset(email);
    setIsSendingReset(false);

    if (resetError) {
      errorToast(mapAuthErrorToKorean(resetError));
      return;
    }

    toast.success("비밀번호 재설정 이메일을 발송했습니다.");
  }

  function handleDeleteDialogOpenChange(nextOpen: boolean) {
    setIsDeleteConfirmOpen(nextOpen);

    if (!nextOpen) {
      clearAccountDeletePending();
      setDeletePassword("");
      setDeleteError(null);
      setIsRedirectingForOAuth(false);
    }
  }

  function handleModalOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setIsDeleteConfirmOpen(false);
      setIsReauthRequiredOpen(false);
      setDeletePassword("");
      setDeleteError(null);
      setIsRedirectingForOAuth(false);
      clearAccountDeletePending();
    }

    onOpenChange(nextOpen);
  }

  async function handleDeleteAccount() {
    try {
      await deleteMyAccount();
      clearAccountDeletePending();

      await Logout();
      toast.success("회원 탈퇴가 완료되었습니다.");
      onOpenChange(false);
      navigate("/", { replace: true });
    } catch (deleteAccountError) {
      setDeleteError(mapDeleteAccountError(deleteAccountError));
    }
  }

  async function handleDeleteWithPassword() {
    if (!email) return;

    const password = deletePassword.trim();
    if (!password) {
      setDeleteError("비밀번호를 입력해 주세요.");
      return;
    }

    setDeleteError(null);
    setIsDeleting(true);
    const { error: reauthError } = await reauthenticateWithPassword(
      email,
      password,
    );

    if (reauthError) {
      setIsDeleting(false);
      setDeleteError(mapAuthErrorToKorean(reauthError));
      return;
    }

    await handleDeleteAccount();
    setIsDeleting(false);
  }

  async function handleStartOAuthReauth() {
    if (!oauthProvider) return;

    setDeleteError(null);
    setIsReauthRequiredOpen(false);
    setIsRedirectingForOAuth(true);
    setAccountDeletePending(oauthProvider);

    const { error: oauthError } = await signInWithOAuthForReauth(
      oauthProvider,
      "/home",
    );

    if (oauthError) {
      clearAccountDeletePending();
      setIsRedirectingForOAuth(false);
      setDeleteError(mapAuthErrorToKorean(oauthError));
    }
  }

  async function handleDeleteWithOAuth() {
    if (!hasRecentReauth) {
      setDeleteError(null);
      setIsDeleteConfirmOpen(false);
      setIsReauthRequiredOpen(true);
      return;
    }

    setDeleteError(null);
    setIsDeleting(true);
    await handleDeleteAccount();
    setIsDeleting(false);
  }

  async function handleConfirmDelete() {
    if (shouldDeleteWithPassword) {
      await handleDeleteWithPassword();
      return;
    }
    await handleDeleteWithOAuth();
  }

  return (
    <Dialog open={open} onOpenChange={handleModalOpenChange}>
      <DialogContent className="bg-bg-elevated sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>프로필 설정</DialogTitle>
          <DialogDescription className="sr-only">
            계정 이메일 확인, 닉네임 변경, 비밀번호 재설정 및 회원 탈퇴를 진행할
            수 있습니다.
          </DialogDescription>
        </DialogHeader>

        <ProfileAccountSection
          email={email}
          nickname={nickname}
          nicknameError={error}
          isNicknameDirty={isNicknameDirty}
          isSubmittingNickname={isSubmitting}
          shouldDeleteWithPassword={shouldDeleteWithPassword}
          isSendingReset={isSendingReset}
          onNicknameChange={(value) => {
            setNickname(value);
            setError(null);
          }}
          onSaveNickname={handleSaveNickname}
          onSendPasswordReset={handleSendPasswordReset}
          onOpenDeleteConfirm={() => {
            setDeleteError(null);
            setDeletePassword("");
            setIsDeleteConfirmOpen(true);
          }}
        />

        <AccountDeleteDialogs
          email={email}
          isDeleteConfirmOpen={isAlertOpen}
          isReauthRequiredOpen={isReauthRequiredOpen}
          shouldDeleteWithPassword={shouldDeleteWithPassword}
          deletePassword={deletePassword}
          deleteError={deleteError}
          canSubmitDelete={canSubmitDelete}
          isDeleting={isDeleting}
          isRedirectingForOAuth={isRedirectingForOAuth}
          reauthWindowMinutes={reauthWindowMinutes}
          oauthProviderLabel={oauthProviderLabel}
          onDeleteConfirmOpenChange={handleDeleteDialogOpenChange}
          onReauthRequiredOpenChange={setIsReauthRequiredOpen}
          onDeletePasswordChange={(value) => {
            setDeletePassword(value);
            setDeleteError(null);
          }}
          onConfirmDelete={handleConfirmDelete}
          onStartOAuthReauth={handleStartOAuthReauth}
        />
      </DialogContent>
    </Dialog>
  );
}
