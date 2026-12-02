import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./features/auth/hooks/useAuth";

type AuthGuardProps = {
  children: ReactNode;
  redirectTo?: string;
};

export default function AuthGuard({
  children,
  redirectTo = "/login",
}: AuthGuardProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-dvh w-full items-center justify-center"
      >
        <span className="typo-label-sm text-text-secondary">
          불러오는 중...
        </span>
      </div>
    );
  }

  if (!user) return <Navigate to={redirectTo} replace />;

  return <>{children}</>;
}
