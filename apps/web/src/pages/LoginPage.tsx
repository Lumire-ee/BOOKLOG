import { useState } from "react";
import { LoginWithEmail, signInWithOAuth } from "../features/auth/api/authApi";
import { mapAuthErrorToKorean } from "../features/auth/lib/mapAuthErrorToKorean";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { FormValues, Feedback } from "../features/auth/lib/types";
import { Link, useNavigate } from "react-router-dom";
import googleG from "@/assets/google_g.svg";
import KakaoSymbol from "@/assets/kakao_symbol.svg";
import UserLayout from "../layouts/UserLayout";
import {
  EmailField,
  PasswordField,
} from "../features/auth/components/UserFormFields";
import {
  emailRules,
  loginPasswordRules,
} from "../features/auth/lib/validation";
import { useAuthForm } from "../features/auth/hooks/useAuthForm";
import { getGuestBookCount } from "@/features/guest/lib/guestStorage";

export default function LoginPage() {
  const [oauthLoading, setOauthLoading] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const guestBookCount = getGuestBookCount();

  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useAuthForm();

  const isBusy = isSubmitting || oauthLoading;

  async function onLogin(values: FormValues) {
    setFeedback(null);

    const { data, error } = await LoginWithEmail(values.email, values.password);

    if (error) {
      setFeedback({ type: "error", message: mapAuthErrorToKorean(error) });
      return;
    }

    if (data.user) {
      navigate("/onboarding");
      return;
    }
  }

  async function handleOAuthLogin(provider: "google" | "kakao") {
    setOauthLoading(true);
    setFeedback(null);

    try {
      const { error } = await signInWithOAuth(provider);
      if (error) {
        setOauthLoading(false);
        setFeedback({ type: "error", message: mapAuthErrorToKorean(error) });
      }
    } catch {
      setOauthLoading(false);
      setFeedback({
        type: "error",
        message: "소셜 로그인 요청 중 오류가 발생했습니다. 다시 시도해주세요.",
      });
    }
  }

  return (
    <UserLayout
      title="BookLog 로그인"
      subtitle={
        guestBookCount > 0
          ? `체험 기록 ${guestBookCount}권은 로그인하면 계정에 자동 저장됩니다`
          : "독서 기록을 시작해보세요"
      }
      footer={
        <>
          <div className="mt-4 flex items-center justify-center">
            <Button
              variant="authText"
              onClick={() => navigate("/forgot-password")}
            >
              비밀번호를 잊으셨나요?
            </Button>
          </div>
          <div className="flex items-center justify-center space-x-2">
            <p className="typo-label-sm text-text-secondary">
              아직 계정이 없으신가요?
            </p>
            <Button variant="authText" onClick={() => navigate("/signup")}>
              회원가입
            </Button>
          </div>
          <div className="mt-2 flex items-center justify-center">
            <Link
              to="/privacy-policy"
              className="typo-label-sm text-text-primary inline-flex min-h-7 items-center py-1 underline-offset-4 transition-colors hover:bg-transparent hover:underline"
            >
              개인정보 처리방침
            </Link>
          </div>
        </>
      }
    >
      <form
        onSubmit={handleSubmit(onLogin)}
        className="border-border-default bg-bg-surface space-y-6 rounded-2xl border p-6 sm:p-8"
      >
        <div className="space-y-2">
          <Button
            type="button"
            variant="oauthGoogle"
            disabled={isBusy}
            onClick={() => handleOAuthLogin("google")}
          >
            <img
              className="pointer-events-none h-5 w-5 shrink-0 select-none"
              src={googleG}
              alt=""
              aria-hidden="true"
            />
            <span className="typo-label-sm text-black select-none">
              Google로 시작하기
            </span>
          </Button>
          <Button
            type="button"
            variant="oauthKakao"
            disabled={isBusy}
            onClick={() => handleOAuthLogin("kakao")}
          >
            <div className="flex items-center gap-2">
              <img
                className="pointer-events-none h-5 w-5 shrink-0 select-none"
                src={KakaoSymbol}
                alt=""
                aria-hidden="true"
              />
              <span className="text-brand-kakao-text typo-label-sm select-none">
                Kakao로 시작하기
              </span>
            </div>
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="typo-label-sm text-text-tertiary">OR</span>
          <Separator className="flex-1" />
        </div>

        <div className="space-y-4">
          <EmailField register={register} errors={errors} rules={emailRules} />
          <PasswordField
            register={register}
            errors={errors}
            rules={loginPasswordRules}
            autoComplete="current-password"
          />
        </div>

        {feedback && (
          <p
            className={`typo-label-sm ${
              feedback.type === "error"
                ? "text-status-danger"
                : "text-status-success"
            }`}
          >
            {feedback.message}
          </p>
        )}
        <Button type="submit" variant="authPrimary" disabled={isBusy}>
          로그인
        </Button>
      </form>
    </UserLayout>
  );
}
