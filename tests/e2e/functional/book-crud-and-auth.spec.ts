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
    // 4-1. 비로그인 보호 라우트 접근 → /admin은 랜딩(/), /onboarding은 로그인(/login) 리다이렉트
    await installBookLogMocks(page, { authenticated: false });
    await page.goto("/admin");
    await page.waitForURL((url) => url.pathname === "/");
    await page.goto("/onboarding");
    await page.waitForURL((url) => url.pathname === "/login");

    // 4-2. 일반 로그인 계정의 /admin 접근 → 403 권한 차단 안내
    await installBookLogMocks(page, { authenticated: true });
    await page.goto("/admin");
    await expect(page.getByText(/관리자 권한|접근 권한/)).toBeVisible();
  });

  test("5. 비로그인 체험 모드 — 3권 제한, 통계 잠금, 로그인 후 자동 이관", async ({
    page,
  }) => {
    await installBookLogMocks(page, { authenticated: false });

    // 5-1. 랜딩에서 로그인 없이 체험하기 진입
    await page.goto("/");
    await page.getByRole("link", { name: "로그인 없이 체험하기" }).click();
    await page.waitForURL((url) => url.pathname === "/home");
    await expect(page.getByText("0 / 3권 등록됨")).toBeVisible();

    // 5-2. 비로그인 상태에서 3권 등록 후 4권째 제한 확인
    await page.evaluate(() => {
      const now = new Date().toISOString();
      const books = [1, 2, 3].map((n) => ({
        id: `guest-ub-seed-${n}`,
        user_id: "__guest__",
        book_id: `guest-book-seed-${n}`,
        folder_id: null,
        status: n === 1 ? "completed" : "to_read",
        start_date: n === 1 ? "2026-11-01" : null,
        end_date: n === 1 ? "2026-11-10" : null,
        current_page: n === 1 ? 300 : null,
        rating: n === 1 ? 4.5 : null,
        notes_md: n === 1 ? "게스트 메모" : null,
        created_at: now,
        page_count_override: null,
        book: {
          id: `guest-book-seed-${n}`,
          isbn: `978890000000${n}`,
          title: `체험 도서 ${n}`,
          author: `체험 저자 ${n}`,
          thumbnail: "https://example.com/1984.png",
          publisher: "체험출판사",
          page_count: 300,
          kdc_code: "800",
          genre: "문학",
          created_at: now,
        },
      }));
      window.localStorage.setItem(
        "booklog:guest-data:v1",
        JSON.stringify({ version: 1, books, folders: [] }),
      );
    });

    await page.reload();
    await expect(page.getByText("3 / 3권 등록됨")).toBeVisible();

    const searchInput = page.locator("#book-search-input");
    await searchInput.click();
    await searchInput.fill("1984");
    await searchInput.press("Enter");
    const addButton = page.getByRole("button", { name: "1984 추가" });
    await expect(addButton).toBeVisible();
    await addButton.click();

    await expect(
      page.getByText("로그인 없이 최대 3권까지 등록할 수 있어요."),
    ).toBeVisible();

    // 5-3. 비로그인 통계 페이지: 기본 '독서 여권' 임시 체험 + '상세 통계' 탭은 잠금 오버레이
    await page.goto("/stats");
    await expect(page.getByText("TEMPORARY PASS")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "로그인하고 영구 여권 발급받기" }),
    ).toBeVisible();

    await page.getByRole("tab", { name: "상세 통계" }).click();
    await expect(
      page.getByText("상세 독서 분석은 로그인 후 볼 수 있어요"),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "로그인하고 전체 통계 보기" }),
    ).toBeVisible();

    // 5-4. 로그인 세션 전환 시 게스트 기록 자동 이관 및 로컬 게스트 저장소 정리
    const { db } = await installBookLogMocks(page, {
      initialBooks: [],
      authenticated: true,
    });
    await page.goto("/home");
    await expect.poll(() => db.size, { timeout: 10_000 }).toBe(3);
    const remainingGuest = await page.evaluate(() =>
      window.localStorage.getItem("booklog:guest-data:v1"),
    );
    expect(remainingGuest).toBeNull();
  });
});
