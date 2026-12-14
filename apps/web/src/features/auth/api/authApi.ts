import { supabase } from "@/lib/supabaseClient";
import { clearUserBooksCache } from "@/features/books/detail/lib/userBooksCache";
import { clearProfileNicknameCache } from "@/features/profile/lib/profileNicknameCache";
import { clearSessionCookie } from "./sessionCookieApi";

export async function SignupWithEmail(email: string, password: string) {
  return supabase.auth.signUp({ email, password });
}

export async function LoginWithEmail(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function reauthenticateWithPassword(
  email: string,
  password: string,
) {
  return supabase.auth.signInWithPassword({ email, password });
}

export async function Logout() {
  clearUserBooksCache();
  clearProfileNicknameCache();
  await clearSessionCookie();
  return supabase.auth.signOut();
}

export async function requestPasswordReset(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
}

export async function updatePassword(password: string) {
  return supabase.auth.updateUser({ password });
}

export async function signInWithOAuth(provider: "google" | "kakao") {
  return supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/onboarding` },
  });
}

export async function signInWithOAuthForReauth(
  provider: "google" | "kakao",
  redirectPath = "/home",
) {
  return supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}${redirectPath}` },
  });
}
