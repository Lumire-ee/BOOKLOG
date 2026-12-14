import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/lib/supabaseClient";
import {
  clearUserBooksCache,
  pruneOtherUserBooksCache,
} from "@/features/books/detail/lib/userBooksCache";
import {
  clearProfileNicknameCache,
  pruneOtherProfileNicknameCache,
} from "@/features/profile/lib/profileNicknameCache";
import { hasGuestData } from "@/features/guest/lib/guestStorage";
import { migrateGuestDataToAccount } from "@/features/guest/lib/migrateGuestData";
import { AuthContext, type AuthState } from "./AuthContext";
import {
  clearSessionCookie,
  restoreSessionFromCookie,
  syncSessionCookie,
} from "../api/sessionCookieApi";

function readStoredInitialSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith("sb-") || !key.endsWith("-auth-token")) {
        continue;
      }
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<Session> | null;
      if (parsed?.access_token && parsed?.user?.id) {
        return parsed as Session;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [initialStoredSession] = useState<Session | null>(() =>
    readStoredInitialSession(),
  );
  const [user, setUser] = useState<User | null>(
    () => initialStoredSession?.user ?? null,
  );
  const [session, setSession] = useState<Session | null>(
    () => initialStoredSession,
  );
  const [loading, setLoading] = useState<boolean>(() => !initialStoredSession);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const lastUserIdRef = useRef<string | null>(
    initialStoredSession?.user?.id ?? null,
  );

  useEffect(() => {
    let mounted = true;

    const runGuestMigrationIfNeeded = () => {
      if (!hasGuestData()) return;

      void migrateGuestDataToAccount().then(async (result) => {
        if (!mounted) return;

        clearUserBooksCache();
        clearProfileNicknameCache();
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["userBooks"] }),
          queryClient.invalidateQueries({ queryKey: ["libraryFolders"] }),
        ]);

        if (result.migratedBooks > 0) {
          toast.success(
            `체험 기록 ${result.migratedBooks}권이 계정에 저장되었습니다.`,
            { duration: 5000 },
          );
        } else if (result.skippedBooks > 0 && result.failedBooks === 0) {
          toast.info("체험 중 등록한 책은 이미 계정에 저장되어 있습니다.", {
            duration: 4000,
          });
        }

        if (result.failedBooks > 0) {
          toast.error(
            `일부 체험 기록(${result.failedBooks}권)을 저장하지 못했습니다. 다시 로그인하면 재시도합니다.`,
            { duration: 5000 },
          );
        }
      });
    };

    const applyActiveUser = (nextUserId: string | null) => {
      const prevUserId = lastUserIdRef.current;
      if (prevUserId && nextUserId && prevUserId !== nextUserId) {
        clearUserBooksCache();
        clearProfileNicknameCache();
        queryClient.clear();
      }
      if (nextUserId) {
        pruneOtherUserBooksCache(nextUserId);
        pruneOtherProfileNicknameCache(nextUserId);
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
          runGuestMigrationIfNeeded();
          return;
        }

        // localStorage 세션이 비어 있을 때(예: iOS Safari 7일 ITP 삭제) HttpOnly 쿠키로 복원 시도
        const restored = await restoreSessionFromCookie();
        if (!mounted) return;
        applyActiveUser(restored?.user?.id ?? null);
        if (!restored) {
          clearUserBooksCache();
          clearProfileNicknameCache();
        } else {
          runGuestMigrationIfNeeded();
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
          clearProfileNicknameCache();
          if (event === "SIGNED_OUT") {
            void clearSessionCookie();
          }
          queryClient.clear();
        } else if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          void syncSessionCookie(nextSession);
          if (event === "SIGNED_IN") {
            runGuestMigrationIfNeeded();
          }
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
