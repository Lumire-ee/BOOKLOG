import { Platform } from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { makeRedirectUri } from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { supabase } from "@/src/lib/supabase";

WebBrowser.maybeCompleteAuthSession();

const WEB_OAUTH_BRIDGE_BASE =
  process.env.EXPO_PUBLIC_WEB_BASE_URL?.trim().replace(/\/+$/, "") ||
  "https://daily-booklog.cloud";

export function getOAuthRedirectUri(): string {
  return makeRedirectUri({
    scheme: "booklog",
    path: "auth/callback",
  });
}

function buildSupabaseRedirectTo(appRedirectUri: string): string {
  // Expo Go(exp://)는 Supabase Redirect URLs 검증에서 Site URL로 폴백되는 경우가 있어
  // 허용된 HTTPS 브릿지(/mobile-auth)를 경유해 앱 스킴으로 안전하게 복귀시킵니다.
  if (appRedirectUri.startsWith("exp://")) {
    return `${WEB_OAUTH_BRIDGE_BASE}/mobile-auth?target=${encodeURIComponent(
      appRedirectUri,
    )}`;
  }
  return appRedirectUri;
}

function parseCallbackParams(url: string): Record<string, string> {
  const result: Record<string, string> = {};
  const [, queryAndHash = ""] = url.split("?");
  const [queryPart = "", hashFromQuery = ""] = queryAndHash.split("#");
  const hashPart =
    hashFromQuery || (url.includes("#") ? (url.split("#")[1] ?? "") : "");

  for (const segment of [queryPart, hashPart]) {
    if (!segment) continue;
    const searchParams = new URLSearchParams(segment);
    searchParams.forEach((value, key) => {
      result[key] = value;
    });
  }

  return result;
}

export async function createSessionFromUrl(url: string): Promise<boolean> {
  const params = parseCallbackParams(url);

  if (params.error || params.error_description) {
    throw new Error(params.error_description || params.error);
  }

  // PKCE code flow 지원
  if (params.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(params.code);
    if (error) throw error;
    return true;
  }

  // Implicit token flow 지원
  const { access_token, refresh_token } = params;
  if (!access_token || !refresh_token) {
    return false;
  }

  const { error } = await supabase.auth.setSession({
    access_token,
    refresh_token,
  });
  if (error) throw error;
  return true;
}

/**
 * Google / Kakao (및 Android Apple 폴백) OAuth 로그인
 */
export async function signInWithOAuthProvider(
  provider: "google" | "kakao" | "apple",
): Promise<boolean> {
  const appRedirectUri = getOAuthRedirectUri();
  const redirectTo = buildSupabaseRedirectTo(appRedirectUri);
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) throw error;
  if (!data?.url) {
    throw new Error("소셜 로그인 URL을 생성하지 못했습니다.");
  }

  const result = await WebBrowser.openAuthSessionAsync(
    data.url,
    appRedirectUri,
  );
  if (result.type === "success" && result.url) {
    return createSessionFromUrl(result.url);
  }

  return false;
}

/**
 * Sign in with Apple
 * - iOS: expo-apple-authentication 네이티브 시트 → supabase.auth.signInWithIdToken
 * - Android/Web: Supabase Apple OAuth 웹 플로우 폴백
 */
export async function signInWithApple(): Promise<boolean> {
  if (Platform.OS !== "ios") {
    return signInWithOAuthProvider("apple");
  }

  const isAvailable = await AppleAuthentication.isAvailableAsync();
  if (!isAvailable) {
    return signInWithOAuthProvider("apple");
  }

  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    if (!credential.identityToken) {
      throw new Error("Apple 인증 토큰을 받지 못했습니다.");
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: credential.identityToken,
    });
    if (error) throw error;

    // Apple은 최초 로그인 시에만 fullName을 반환하므로 메타데이터에 즉시 보존
    if (credential.fullName) {
      const nameParts = [
        credential.fullName.familyName,
        credential.fullName.givenName,
      ].filter(Boolean);
      const fullName = nameParts.join("").trim();
      if (fullName) {
        await supabase.auth.updateUser({
          data: {
            full_name: fullName,
            given_name: credential.fullName.givenName ?? undefined,
            family_name: credential.fullName.familyName ?? undefined,
          },
        });
      }
    }

    return true;
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "ERR_REQUEST_CANCELED"
    ) {
      return false;
    }
    throw err;
  }
}
