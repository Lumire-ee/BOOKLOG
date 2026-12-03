import { expect, test } from "@playwright/test";
import {
  createSampleUserBook,
  installBookLogMocks,
} from "../helpers/mockBackend";
import {
  getTestAccountCredentials,
  loginWithRealAccount,
} from "../helpers/testAccount";

const { hasRealAccount: USE_REAL_ACCOUNT } = getTestAccountCredentials();

test.describe("기능적 E2E — 도서 검색·등록·수정·삭제 및 권한 차단", () => {
  if (USE_REAL_ACCOUNT) {
    test("1~3. [실제 DB] 테스트 계정 로그인 → 검색·등록 → 수정·새로고침 유지 → 삭제 플로우", async ({
      page,
    }) => {
      test.setTimeout(60_000);

      // 1. 실제 테스트 계정 로그인
      await loginWithRealAccount(page);

      const searchInput = page.locator("#book-search-input");
      await expect(searchInput).toBeVisible();

      // 2. 도서 검색 → 등록 → 실제 Supabase DB 저장 → 목록 반영
      const uniqueMemo = `E2E-실제DB-검증-${Date.now()}`;
      await searchInput.click();
      await searchInput.fill("1984");
      await searchInput.press("Enter");

      const firstAddButton = page
        .locator('button[aria-label$=" 추가"]')
        .first();
      await expect(firstAddButton).toBeVisible({ timeout: 15_000 });
      const addLabel = (await firstAddButton.getAttribute("aria-label")) ?? "";
      const bookTitle = addLabel.replace(/ 추가$/, "").trim();

      const rpcPromise = page.waitForResponse(
        (res) =>
          res.url().includes("/rest/v1/rpc/add_book_to_user") &&
          res.status() === 200,
      );
      await firstAddButton.click();
      const rpcResponse = await rpcPromise;
      const rpcJson = (await rpcResponse.json()) as {
        userBookId?: string;
      };
      expect(rpcJson.userBookId).toBeTruthy();
      const userBookId = rpcJson.userBookId!;

      // 목록 반영 확인
      await expect(page.getByText(bookTitle).first()).toBeVisible({
        timeout: 10_000,
      });

      // 3. 도서 상세 수정 → 실제 DB 저장 → 새로고침 후 유지
      await page.goto(`/home?bookId=${userBookId}`);
      const dialog = page.getByLabel("책 상세 정보");
      await expect(dialog).toBeVisible();

      const patchPromise = page.waitForResponse(
        (res) =>
          res.url().includes(`/api/user-books/${userBookId}`) &&
          res.request().method() === "PATCH" &&
          res.status() === 200,
      );

      const notesInput =
        dialog.getByPlaceholder(/기억하고 싶은 문장|메모|생각/i);
      await notesInput.fill(uniqueMemo);
      await notesInput.blur();
      await patchPromise;

      await page.reload();
      await expect(dialog).toBeVisible();
      await expect(
        dialog.getByPlaceholder(/기억하고 싶은 문장|메모|생각/i),
      ).toHaveValue(uniqueMemo, { timeout: 10_000 });

      // 4. 도서 삭제 → 실제 DB 삭제 → 새로고침 후 미노출 확인
      const deletePromise = page.waitForResponse(
        (res) =>
          res.request().method() === "DELETE" &&
          (res.url().includes("/rest/v1/user_books") ||
            res.url().includes(`/api/user-books/${userBookId}`)) &&
          res.status() >= 200 &&
          res.status() < 300,
      );

      await dialog.getByRole("button", { name: "도서 삭제" }).click();
      const confirmButton = page.getByRole("button", { name: "삭제" }).last();
      await expect(confirmButton).toBeVisible();
      await confirmButton.click();
      await deletePromise;
      await expect(dialog).toBeHidden();

      await page.reload();
      await expect(page.locator(`a[href*="${userBookId}"]`)).toHaveCount(0);
    });
  } else {
    test("1. 도서 검색 → 등록 → DB 저장 → 서재 목록 반영 플로우", async ({
      page,
    }) => {
      const { db } = await installBookLogMocks(page, {
        initialBooks: [],
        authenticated: true,
      });

      await page.goto("/home");
      const searchInput = page.locator("#book-search-input");
      await expect(searchInput).toBeVisible();

      await searchInput.click();
      await searchInput.fill("1984");
      await searchInput.press("Enter");

      const addButton = page.getByRole("button", { name: "1984 추가" });
      await expect(addButton).toBeVisible();
      await addButton.click();

      await expect.poll(() => db.size).toBe(1);
      await expect(page.getByText("1984").first()).toBeVisible();
      await expect(page.getByText("총 1권")).toBeVisible();
    });

    test("2. 도서 상세 수정 → 저장 → 새로고침 후 DB 값 유지 플로우", async ({
      page,
    }) => {
      const initial = createSampleUserBook({
        status: "reading",
        current_page: 100,
        notes_md: "초기 메모",
      });
      const { patchLog } = await installBookLogMocks(page, {
        initialBooks: [initial],
        authenticated: true,
      });

      await page.goto(`/home?bookId=${initial.id}`);
      const dialog = page.getByLabel("책 상세 정보");
      await expect(dialog).toBeVisible();

      const pageInput = dialog.getByLabel("읽은 페이지");
      await pageInput.fill("250");
      await pageInput.blur();

      const notesInput =
        dialog.getByPlaceholder(/기억하고 싶은 문장|메모|생각/i);
      await notesInput.fill("새로고침 후에도 유지되어야 하는 메모");
      await notesInput.blur();

      await expect.poll(() => patchLog.length).toBeGreaterThan(0);

      await page.reload();
      await expect(dialog).toBeVisible();
      await expect(dialog.getByLabel("읽은 페이지")).toHaveValue("250");
      await expect(
        dialog.getByPlaceholder(/기억하고 싶은 문장|메모|생각/i),
      ).toHaveValue("새로고침 후에도 유지되어야 하는 메모");
    });

    test("3. 도서 삭제 후 목록 제거 및 새로고침 후 미노출 검증", async ({
      page,
    }) => {
      const initial = createSampleUserBook();
      const { db } = await installBookLogMocks(page, {
        initialBooks: [initial],
        authenticated: true,
      });

      await page.goto(`/home?bookId=${initial.id}`);
      const dialog = page.getByLabel("책 상세 정보");
      await expect(dialog).toBeVisible();

      await dialog.getByRole("button", { name: "도서 삭제" }).click();

      const confirmButton = page.getByRole("button", { name: "삭제" }).last();
      await expect(confirmButton).toBeVisible();
      await confirmButton.click();

      await expect.poll(() => db.size).toBe(0);
      await expect(dialog).toBeHidden();

      await page.reload();
      await expect(page.getByText("1984")).toHaveCount(0);
    });
  }

  test("4. 권한 차단 — 비로그인 보호 라우트 리다이렉트 및 일반 계정의 어드민 403 차단", async ({
    page,
  }) => {
    // 4-1. 비로그인 보호 라우트 접근 → 랜딩(/) 리다이렉트
    await installBookLogMocks(page, { authenticated: false });
    for (const protectedPath of ["/home", "/stats", "/discover", "/admin"]) {
      await page.goto(protectedPath);
      await page.waitForURL((url) => url.pathname === "/");
    }

    // 4-2. 일반 로그인 계정의 /admin 접근 → 403 권한 차단 안내
    await installBookLogMocks(page, { authenticated: true });
    await page.goto("/admin");
    await expect(page.getByText(/관리자 권한|접근 권한/)).toBeVisible();
  });
});
