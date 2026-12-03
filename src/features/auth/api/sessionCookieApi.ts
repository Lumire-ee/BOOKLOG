import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { API_BASE_URL } from "@/shared/constants/apiBaseUrl";

const AUTH_CSRF_HEADER = { "X-BookLog-Auth-Request": "1" };
const RESTORE_TIMEOUT_MS = 3_000;

let lastSyncedRefreshToken: string | null = null;

type RefreshResponse = {
  access_token?: string;
  refresh_token?: string;
};

/**
 * 로그인 또는 토큰 갱신 시 refresh_token을 백엔드 HttpOnly 쿠키에 동기화합니다.
 * 백엔드 미연결·오프라인 등 실패 상황에서는 기존 localStorage 세션을 방해하지 않도록 조용히 무시합니다.
 */
export async function syncSessionCookie(
  session: Session | null,
): Promise<boolean> {
  const accessToken = session?.access_token;
  const refreshToken = session?.refresh_token;
  if (!accessToken || !refreshToken) return false;
  if (lastSyncedRefreshToken === refreshToken) return true;

  try {
    const url = new URL("/api/auth/session", API_BASE_URL);
    const res = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        ...AUTH_CSRF_HEADER,
      },
      body: JSON.stringify({ refreshToken }),
    });

    if (res.ok) {
      lastSyncedRefreshToken = refreshToken;
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * localStorage 세션이 비어 있을 때(예: iOS Safari 7일 ITP 자동 삭제 이후)
 * 백엔드 HttpOnly 쿠키로 Supabase 세션을 자동 복원합니다.
 */
export async function restoreSessionFromCookie(): Promise<Session | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RESTORE_TIMEOUT_MS);

  try {
    const url = new URL("/api/auth/refresh", API_BASE_URL);
    const res = await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        ...AUTH_CSRF_HEADER,
      },
      signal: controller.signal,
    });

    if (res.status !== 200) {
      return null;
    }

    const payload = (await res.json()) as RefreshResponse;
    if (!payload.access_token || !payload.refresh_token) {
      return null;
    }

    const { data, error } = await supabase.auth.setSession({
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
    });

    if (error || !data.session) {
      return null;
    }

    lastSyncedRefreshToken = data.session.refresh_token;
    return data.session;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 로그아웃 시 백엔드 HttpOnly 쿠키를 즉시 만료시킵니다.
 */
export async function clearSessionCookie(): Promise<void> {
  lastSyncedRefreshToken = null;
  try {
    const url = new URL("/api/auth/logout", API_BASE_URL);
    await fetch(url, {
      method: "POST",
      credentials: "include",
      headers: {
        ...AUTH_CSRF_HEADER,
      },
    });
  } catch {
    // 네트워크 실패 시에도 로컬 로그아웃은 계속 진행
  }
}

export function resetSessionCookieSyncCache() {
  lastSyncedRefreshToken = null;
}
