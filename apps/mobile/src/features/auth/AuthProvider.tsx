import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Alert } from "react-native";
import * as Linking from "expo-linking";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/src/lib/supabase";
import { queryClient } from "@/src/lib/queryClient";
import { createSessionFromUrl } from "./socialAuth";
import { migrateGuestDataToAccount } from "@/src/features/guest/migrateGuestData";
import type { Profile } from "@/src/types/db";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isGuest: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const migratingRef = useRef(false);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (!error && data) {
        setProfile(data as Profile);
      } else {
        setProfile(null);
      }
    } catch {
      setProfile(null);
    }
  }, []);

  const handlePostSignInMigration = useCallback(async () => {
    if (migratingRef.current) return;
    migratingRef.current = true;
    try {
      const result = await migrateGuestDataToAccount();
      if (result && result.migratedBooks > 0) {
        await queryClient.invalidateQueries({ queryKey: ["userBooks"] });
        await queryClient.invalidateQueries({ queryKey: ["libraryFolders"] });
        Alert.alert(
          "체험 기록 저장 완료",
          `비로그인 상태로 기록한 도서 ${result.migratedBooks}권이 내 서재로 안전하게 옮겨졌습니다.`,
        );
      }
    } finally {
      migratingRef.current = false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setIsLoading(false);
      if (data.session?.user) {
        void loadProfile(data.session.user.id);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      setIsLoading(false);

      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
        if (event === "SIGNED_IN") {
          void handlePostSignInMigration();
        }
      } else {
        setProfile(null);
      }

      void queryClient.invalidateQueries({ queryKey: ["userBooks"] });
      void queryClient.invalidateQueries({ queryKey: ["libraryFolders"] });
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [handlePostSignInMigration, loadProfile]);

  // OAuth / 매직링크 딥링크 수신 처리
  const incomingUrl = Linking.useURL();
  useEffect(() => {
    if (!incomingUrl) return;
    if (
      incomingUrl.includes("auth/callback") ||
      incomingUrl.includes("access_token=") ||
      incomingUrl.includes("code=")
    ) {
      void createSessionFromUrl(incomingUrl).catch(() => {
        // 이미 처리된 콜백 또는 유효하지 않은 URL 무시
      });
    }
  }, [incomingUrl]);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    await loadProfile(session.user.id);
  }, [loadProfile, session?.user]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    queryClient.clear();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      isLoading,
      isGuest: !session?.user,
      refreshProfile,
      signOut,
    }),
    [isLoading, profile, refreshProfile, session, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
