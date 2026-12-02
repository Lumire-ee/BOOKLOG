import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import StateFallback from "@/components/StateFallback";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { upsertProfileNickname } from "@/features/profile/api/profileApi";
import SetNicknameModal from "@/features/profile/components/SetNicknameModal";
import { useProfileNickname } from "@/features/profile/hooks/useProfileNickname";
import { normalizeNickname } from "@/features/profile/lib/validation";

type SubmitResult = { ok: true } | { ok: false; message: string };

export default function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();

  const {
    data: nickname,
    isLoading: isNicknameLoading,
    isError: isNicknameError,
    refetch,
  } = useProfileNickname(user?.id ?? null);

  const upsertMutation = useMutation({
    mutationFn: async (nextNickname: string) => {
      if (!user) throw new Error("로그인 정보가 없습니다.");
      const normalized = normalizeNickname(nextNickname);
      const { error } = await upsertProfileNickname(user.id, normalized);
      if (error) throw error;
      return normalized;
    },
    onSuccess: (normalized) => {
      if (user) {
        queryClient.setQueryData(["profileNickname", user.id], normalized);
      }
      navigate("/home", { replace: true });
    },
  });

  if (authLoading || isNicknameLoading) {
    return null;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (isNicknameError) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center p-4">
        <StateFallback
          variant="card"
          tone="danger"
          role="alert"
          icon={AlertCircle}
          title="프로필 정보를 불러오지 못했습니다."
          action={
            <Button
              type="button"
              variant="authPrimary"
              onClick={() => refetch()}
            >
              다시 시도
            </Button>
          }
          className="max-w-sm rounded-2xl p-6 sm:p-8"
        />
      </div>
    );
  }

  if (nickname) {
    return <Navigate to="/home" replace />;
  }

  async function handleSubmit(nextNickname: string): Promise<SubmitResult> {
    if (!user) return { ok: false, message: "로그인 정보가 없습니다." };

    try {
      await upsertMutation.mutateAsync(nextNickname);
      return { ok: true };
    } catch {
      return { ok: false, message: "닉네임 저장에 실패했습니다." };
    }
  }

  return (
    <SetNicknameModal
      open={true}
      loading={upsertMutation.isPending}
      onSubmit={handleSubmit}
    />
  );
}
