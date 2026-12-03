import type { Page } from "@playwright/test";

export function getTestAccountCredentials() {
  const email = process.env.E2E_TEST_EMAIL?.trim() || "";
  const password = process.env.E2E_TEST_PASSWORD?.trim() || "";
  const supabaseUrl = process.env.VITE_SUPABASE_URL?.trim() || "";
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() || "";

  return {
    email,
    password,
    supabaseUrl,
    supabaseKey,
    hasRealAccount: Boolean(email && password && supabaseUrl && supabaseKey),
  };
}

/**
 * 테스트 시작 전 테스트 계정이 소유한 도서(user_books) 및 폴더(library_folders)를 모두 삭제해
 * 항상 깨끗한 0건 상태에서 빈 화면 스냅샷 → 기능 E2E 순서로 시작할 수 있도록 보장합니다.
 */
export async function resetTestAccountData(): Promise<boolean> {
  const { email, password, supabaseUrl, supabaseKey, hasRealAccount } =
    getTestAccountCredentials();

  if (!hasRealAccount) {
    return false;
  }

  const authRes = await fetch(
    `${supabaseUrl}/auth/v1/token?grant_type=password`,
    {
      method: "POST",
      headers: {
        apikey: supabaseKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    },
  );

  if (!authRes.ok) {
    const errText = await authRes.text();
    throw new Error(
      `[E2E reset] 테스트 계정 로그인 실패 (${authRes.status}): ${errText}`,
    );
  }

  const authJson = (await authRes.json()) as {
    access_token?: string;
    user?: { id?: string };
  };
  const accessToken = authJson.access_token;
  const userId = authJson.user?.id;

  if (!accessToken || !userId) {
    throw new Error("[E2E reset] access_token 또는 user.id를 받지 못했습니다.");
  }

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${accessToken}`,
  };

  // 1. user_books 전체 삭제 (외래키 순서상 폴더보다 먼저 삭제)
  const delBooksRes = await fetch(
    `${supabaseUrl}/rest/v1/user_books?user_id=eq.${encodeURIComponent(userId)}`,
    { method: "DELETE", headers },
  );
  if (!delBooksRes.ok) {
    throw new Error(
      `[E2E reset] user_books 삭제 실패 (${delBooksRes.status}): ${await delBooksRes.text()}`,
    );
  }

  // 2. library_folders 전체 삭제
  const delFoldersRes = await fetch(
    `${supabaseUrl}/rest/v1/library_folders?user_id=eq.${encodeURIComponent(userId)}`,
    { method: "DELETE", headers },
  );
  if (!delFoldersRes.ok) {
    throw new Error(
      `[E2E reset] library_folders 삭제 실패 (${delFoldersRes.status}): ${await delFoldersRes.text()}`,
    );
  }

  return true;
}

export async function loginWithRealAccount(page: Page) {
  const { email, password } = getTestAccountCredentials();
  await page.goto("/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname === "/home", {
    timeout: 15_000,
  });
}
