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
    return <div className="min-h-dvh w-full" />;
  }

  if (!user) return <Navigate to={redirectTo} replace />;

  return <>{children}</>;
}
