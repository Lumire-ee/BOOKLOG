import { useEffect, useMemo } from "react";

const ALLOWED_MOBILE_SCHEMES = ["booklog://", "exp://"];

function buildMobileReturnUrl(): string | null {
  if (typeof window === "undefined") return null;

  const currentUrl = new URL(window.location.href);
  const rawTarget = currentUrl.searchParams.get("target")?.trim() ?? "";

  // Open Redirect 방어: 허용된 네이티브 앱 스킴만 리다이렉트 허용
  if (!ALLOWED_MOBILE_SCHEMES.some((prefix) => rawTarget.startsWith(prefix))) {
    return null;
  }

  // target을 제외한 OAuth 콜백 쿼리 파라미터(code, error 등) 전달
  const forwardedParams = new URLSearchParams();
  currentUrl.searchParams.forEach((value, key) => {
    if (key !== "target") {
      forwardedParams.append(key, value);
    }
  });

  const queryString = forwardedParams.toString();
  const separator = rawTarget.includes("?") ? "&" : "?";
  const withQuery = queryString
    ? `${rawTarget}${separator}${queryString}`
    : rawTarget;

  return `${withQuery}${currentUrl.hash}`;
}

export default function MobileAuthBridgePage() {
  const returnUrl = useMemo(() => buildMobileReturnUrl(), []);

  useEffect(() => {
    if (!returnUrl) return;
    window.location.replace(returnUrl);
  }, [returnUrl]);

  return (
    <main className="bg-bg-base text-text-primary flex min-h-dvh flex-col items-center justify-center p-6 text-center">
      <div className="bg-bg-surface border-border-default flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border p-6">
        <h1 className="text-lg font-semibold">BookLog 앱으로 이동 중...</h1>
        {returnUrl ? (
          <>
            <p className="text-text-secondary text-sm">
              자동으로 앱으로 돌아가지 않으면 아래 버튼을 눌러 주세요.
            </p>
            <a
              href={returnUrl}
              className="bg-action-primary text-text-inverse rounded-md px-4 py-2.5 text-sm font-semibold"
            >
              BookLog 앱 열기
            </a>
          </>
        ) : (
          <p className="text-status-danger text-sm">
            유효하지 않은 모바일 인증 요청입니다. 앱에서 다시 로그인해 주세요.
          </p>
        )}
      </div>
    </main>
  );
}
