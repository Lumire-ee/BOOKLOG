import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./features/auth/hooks/useAuth";

type GuestGuardProps = {
  children: ReactNode;
  redirectTo?: string;
};

export default function GuestGuard({
  children,
  redirectTo = "/home",
}: GuestGuardProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen w-full items-center justify-center"
      >
        <div className="flex items-center gap-2 text-text-secondary">
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          <span className="typo-label-sm">불러오는 중...</span>
        </div>
      </div>
    );
  }

  if (user) return <Navigate to={redirectTo} replace />;

  return <>{children}</>;
}
