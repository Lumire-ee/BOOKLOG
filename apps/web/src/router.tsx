import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import AuthGuard from "./AuthGuard";
import GuestGuard from "./GuestGuard";
import LandingPage from "./pages/LandingPage";
import {
  preloadDiscoverPage,
  preloadHomePage,
  preloadSearchPage,
  preloadStatsPage,
} from "./shared/lib/routePreloaders";

const loadHomePage = preloadHomePage;

function hasStoredSupabaseSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

if (hasStoredSupabaseSession()) {
  void loadHomePage();
}

const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const ForgotPasswordPage = lazy(() => import("./pages/ForgotPasswordPage"));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));
const HomePage = lazy(loadHomePage);
const DiscoverPage = lazy(preloadDiscoverPage);
const SearchPage = lazy(preloadSearchPage);
const StatsPage = lazy(preloadStatsPage);
const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const PrivacyPolicyPage = lazy(() => import("./pages/PrivacyPolicyPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const MobileAuthBridgePage = lazy(() => import("./pages/MobileAuthBridgePage"));

const ROUTE_TITLES: Record<string, string> = {
  "/": "BookLog — 읽는 순간, 기록은 시작됩니다",
  "/home": "홈 | BookLog",
  "/discover": "도서 추천 | BookLog",
  "/stats": "독서 통계 | BookLog",
  "/search": "도서 검색 | BookLog",
  "/login": "로그인 | BookLog",
  "/signup": "회원가입 | BookLog",
  "/forgot-password": "비밀번호 찾기 | BookLog",
  "/reset-password": "비밀번호 재설정 | BookLog",
  "/privacy-policy": "개인정보 처리방침 | BookLog",
  "/onboarding": "시작하기 | BookLog",
  "/admin": "관리자 | BookLog",
};

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = ROUTE_TITLES[pathname] ?? "BookLog";
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return <div className="min-h-dvh w-full" />;
}

export default function AppRouter() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <RouteTitleSync />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/login"
          element={
            <GuestGuard>
              <LoginPage />
            </GuestGuard>
          }
        />
        <Route
          path="/signup"
          element={
            <GuestGuard>
              <SignupPage />
            </GuestGuard>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <GuestGuard>
              <ForgotPasswordPage />
            </GuestGuard>
          }
        />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/mobile-auth" element={<MobileAuthBridgePage />} />
        <Route
          path="/onboarding"
          element={
            <AuthGuard>
              <OnboardingPage />
            </AuthGuard>
          }
        />
        <Route path="/home" element={<HomePage />} />
        <Route path="/discover" element={<DiscoverPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route
          path="/admin"
          element={
            <AuthGuard redirectTo="/">
              <AdminPage />
            </AuthGuard>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
