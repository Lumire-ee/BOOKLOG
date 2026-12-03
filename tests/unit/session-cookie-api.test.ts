import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Session } from "@supabase/supabase-js";

const mockSetSession = vi.fn();

vi.mock("@/lib/supabaseClient", () => ({
  supabase: {
    auth: {
      setSession: (...args: unknown[]) => mockSetSession(...args),
    },
  },
}));

import {
  clearSessionCookie,
  resetSessionCookieSyncCache,
  restoreSessionFromCookie,
  syncSessionCookie,
} from "@/features/auth/api/sessionCookieApi";

function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    access_token: "access-token-1",
    refresh_token: "refresh-token-1",
    token_type: "bearer",
    expires_in: 3600,
    user: {
      id: "user-1",
      aud: "authenticated",
      role: "authenticated",
      email: "reader@booklog.dev",
      app_metadata: {},
      user_metadata: {},
      created_at: "2026-01-01T00:00:00.000Z",
    },
    ...overrides,
  };
}

describe("sessionCookieApi", () => {
  const fetchSpy = vi.fn();

  beforeEach(() => {
    resetSessionCookieSyncCache();
    mockSetSession.mockReset();
    fetchSpy.mockReset();
    vi.stubGlobal("fetch", fetchSpy);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("syncSessionCookie는 credentials: include와 CSRF 헤더로 동기화하고 동일 토큰 중복 요청을 스킵한다", async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));
    const session = createMockSession();

    const first = await syncSessionCookie(session);
    const second = await syncSessionCookie(session);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const [url, init] = fetchSpy.mock.calls[0] as [URL, RequestInit];
    expect(url.pathname).toBe("/api/auth/session");
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer access-token-1",
      "X-BookLog-Auth-Request": "1",
    });
  });

  it("restoreSessionFromCookie는 200 응답 시 supabase.auth.setSession으로 세션을 복원한다", async () => {
    const restoredSession = createMockSession({
      access_token: "restored-access",
      refresh_token: "restored-refresh",
    });
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "restored-access",
          refresh_token: "restored-refresh",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );
    mockSetSession.mockResolvedValue({
      data: { session: restoredSession },
      error: null,
    });

    const result = await restoreSessionFromCookie();

    expect(result).toEqual(restoredSession);
    expect(mockSetSession).toHaveBeenCalledWith({
      access_token: "restored-access",
      refresh_token: "restored-refresh",
    });
  });

  it("restoreSessionFromCookie는 204 또는 네트워크 오류 시 예외 없이 null을 반환한다", async () => {
    fetchSpy.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await restoreSessionFromCookie()).toBeNull();

    fetchSpy.mockRejectedValueOnce(new Error("Network error"));
    expect(await restoreSessionFromCookie()).toBeNull();
  });

  it("clearSessionCookie는 /api/auth/logout 호출 후 동기화 캐시를 초기화한다", async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 204 }));
    const session = createMockSession();

    await syncSessionCookie(session);
    await clearSessionCookie();
    await syncSessionCookie(session);

    expect(fetchSpy).toHaveBeenCalledTimes(3);
    const [logoutUrl] = fetchSpy.mock.calls[1] as [URL];
    expect(logoutUrl.pathname).toBe("/api/auth/logout");
  });
});
