import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import {
  clearUserBooksCache,
  pruneOtherUserBooksCache,
} from "@/features/books/detail/lib/userBooksCache";
import { AuthContext, type AuthState } from "./AuthContext";
import {
  clearSessionCookie,
  restoreSessionFromCookie,
  syncSessionCookie,
} from "../api/sessionCookieApi";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const lastUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const applyActiveUser = (nextUserId: string | null) => {
      const prevUserId = lastUserIdRef.current;
      if (prevUserId && nextUserId && prevUserId !== nextUserId) {
        clearUserBooksCache();
        queryClient.clear();
      }
      if (nextUserId) {
        pruneOtherUserBooksCache(nextUserId);
      }
      lastUserIdRef.current = nextUserId;
    };

    supabase.auth
      .getSession()
      .then(async ({ data: { session: initialSession } }) => {
        if (!mounted) return;
        if (initialSession) {
          applyActiveUser(initialSession.user?.id ?? null);
          setSession(initialSession);
          setUser(initialSession.user ?? null);
          void syncSessionCookie(initialSession);
          return;
        }

        // localStorage 세션이 비어 있을 때(예: iOS Safari 7일 ITP 삭제) HttpOnly 쿠키로 복원 시도
        const restored = await restoreSessionFromCookie();
        if (!mounted) return;
        applyActiveUser(restored?.user?.id ?? null);
        if (!restored) {
          clearUserBooksCache();
        }
        setSession(restored);
        setUser(restored?.user ?? null);
      })
      .catch((err) => {
        console.error("[AuthProvider] Failed to get initial session:", err);
        if (!mounted) return;
        setSession(null);
        setUser(null);
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        applyActiveUser(nextSession?.user?.id ?? null);
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        setLoading(false);

        if (event === "PASSWORD_RECOVERY") {
          setIsPasswordRecovery(true);
        } else if (event === "SIGNED_OUT" || !nextSession) {
          setIsPasswordRecovery(false);
          clearUserBooksCache();
          if (event === "SIGNED_OUT") {
            void clearSessionCookie();
          }
          queryClient.clear();
        } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          void syncSessionCookie(nextSession);
        }
      },
    );

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [queryClient]);

  const value: AuthState = useMemo(
    () => ({ user, session, loading, isPasswordRecovery }),
    [user, session, loading, isPasswordRecovery],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
