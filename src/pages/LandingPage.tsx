import { Suspense, lazy } from "react";
import AppFooter from "@/components/AppFooter";
import BookLogLogo from "@/components/BookLogLogo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import ThemeToggleButton from "@/features/home/components/ThemeToggleButton";
import { Link, Navigate } from "react-router-dom";

const LandingSearchFlowDemo = lazy(
  () => import("@/features/landing/components/LandingSearchFlowDemo"),
);

function hasStoredSupabaseSession(): boolean {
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

export default function LandingPage() {
  const { user, loading } = useAuth();

  if (loading && hasStoredSupabaseSession()) return null;
  if (user) return <Navigate to="/home" replace />;

  return (
    <div className="min-h-dvh w-full overflow-x-clip">
      <div className="mx-auto flex min-h-dvh w-full max-w-6xl min-w-0 flex-col gap-3 px-4 py-4 md:gap-6 md:px-6 md:py-6">
        <header className="sticky top-0 z-20 flex items-center justify-between rounded-2xl bg-transparent px-3 py-2.5 md:px-5 md:py-3">
          <Link to="/" aria-label="BookLog" className="flex items-center gap-3">
            <BookLogLogo className="h-7 sm:h-8" />
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <Button
              asChild
              variant="outline"
              className="bg-text-primary text-text-inverse hover:bg-action-primary-hover rounded-full border-0"
            >
              <Link to="/login">시작하기</Link>
            </Button>
          </div>
        </header>

        <main className="flex min-w-0 flex-1 items-center justify-center">
          <section className="relative h-[90%] w-full min-w-0 self-center overflow-hidden p-2 md:p-4 lg:p-6">
            <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-8">
              <div className="order-1 min-w-0 space-y-8 text-center lg:text-left">
                <h1 className="typo-heading-xl text-text-primary text-3xl md:text-5xl">
                  읽는 순간,
                  <br />
                  기록은 시작됩니다
                </h1>
                <p className="typo-body-sm text-text-secondary md:text-base">
                  거창한 분석이나 요약이 아니어도 좋습니다.
                  <br />
                  마음이 머물렀던 순간을 가볍게 붙잡아 두는 것,
                  <br />
                  기록은 거기서부터 시작됩니다.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
                  <Button
                    asChild
                    variant="outline"
                    className="bg-text-primary text-text-inverse hover:bg-action-primary-hover rounded-full border-0"
                  >
                    <Link to="/login">지금 시작하기</Link>
                  </Button>
                </div>
              </div>

              <article className="order-2 min-w-0 overflow-hidden rounded-2xl border-none">
                <Suspense
                  fallback={
                    <div
                      aria-hidden="true"
                      className="h-[clamp(420px,70vh,720px)] rounded-2xl"
                    />
                  }
                >
                  <LandingSearchFlowDemo />
                </Suspense>
              </article>
            </div>
          </section>
        </main>
        <AppFooter />
      </div>
    </div>
  );
}
