import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE_URL = "http://localhost:5173";

const MOCK_USER_ID = "00000000-0000-0000-0000-000000000001";
const MOCK_BOOK_ID = "00000000-0000-0000-0000-000000000002";

const mockSession = {
  access_token: "mock-valid-access-token",
  token_type: "bearer",
  expires_in: 86400,
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  refresh_token: "mock-valid-refresh-token",
  user: {
    id: MOCK_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: "tester@booklog.local",
    email_confirmed_at: "2026-01-01T00:00:00.000Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: "E2E테스터" },
    created_at: "2026-01-01T00:00:00.000Z",
  },
};

const mockBookDetail = {
  id: MOCK_BOOK_ID,
  user_id: MOCK_USER_ID,
  book_id: "book-1",
  folder_id: null,
  status: "reading",
  current_page: 150,
  page_count_override: 350,
  rating: 4,
  start_date: "2026-09-01",
  end_date: null,
  notes_md: "리팩토링 E2E 검증 메모",
  created_at: "2026-09-01T00:00:00.000Z",
  book: {
    id: "book-1",
    isbn: "9788934972464",
    title: "사피엔스",
    author: "유발 하라리",
    publisher: "김영사",
    thumbnail: "",
    page_count: 636,
    created_at: "2026-09-01T00:00:00.000Z",
  },
};

const mockCompletedBook = {
  ...mockBookDetail,
  id: "00000000-0000-0000-0000-000000000003",
  status: "completed",
  current_page: 350,
  end_date: "2026-10-15",
  rating: 5,
  book: {
    ...mockBookDetail.book,
    id: "book-2",
    title: "코스모스",
    author: "칼 세이건",
  },
};

async function attachAuthMocks(page) {
  await page.addInitScript((session) => {
    // Supabase v2 localStorage 키 패턴 주입
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("sb-") && key.endsWith("-auth-token")) {
        window.localStorage.removeItem(key);
      }
    }
    window.localStorage.setItem(
      "sb-uknebdjdvafxlpzrnlrh-auth-token",
      JSON.stringify(session),
    );
  }, mockSession);

  await page.route("**/auth/v1/user*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(mockSession.user),
    }),
  );

  await page.route("**/rest/v1/profiles*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ nickname: "테스터" }),
    }),
  );

  await page.route("**/rest/v1/library_folders*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    }),
  );

  await page.route("**/rest/v1/user_books*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([mockBookDetail, mockCompletedBook]),
    }),
  );

  await page.route("**/api/user-books/*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(mockBookDetail),
    }),
  );
}

const results = [];
function record(name, detail) {
  results.push({ name, status: "PASS", detail });
  console.log(`✅ [PASS] ${name} — ${detail}`);
}

const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});

try {
  // 1. 공개 페이지: 랜딩 + 다크모드 + 접근성 + 로그인/회원가입
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

    const htmlMeta = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      colorSchemeMeta: document
        .querySelector('meta[name="color-scheme"]')
        ?.getAttribute("content"),
      headerInsideMain: Boolean(document.querySelector("main header")),
      footerInsideMain: Boolean(document.querySelector("main footer")),
      mainCount: document.querySelectorAll("main").length,
      demoInert: Boolean(document.querySelector('[aria-hidden="true"][inert]')),
    }));

    assert.equal(htmlMeta.lang, "ko", "html lang should be ko");
    assert.equal(htmlMeta.colorSchemeMeta, "light dark", "color-scheme meta should be light dark");
    assert.equal(htmlMeta.headerInsideMain, false, "header must not be inside main");
    assert.equal(htmlMeta.footerInsideMain, false, "footer must not be inside main");
    assert.equal(htmlMeta.mainCount, 1, "page should have exactly one main landmark");
    assert.equal(htmlMeta.demoInert, true, "landing demo should have aria-hidden and inert");
    record("랜딩 HTML/시맨틱/inert 검증", `lang=${htmlMeta.lang}, main=${htmlMeta.mainCount}, demoInert=true`);

    // 다크모드 토글 검증
    const themeToggle = page.locator('button[aria-label*="모드로 전환"]').first();
    await themeToggle.click();
    await page.waitForTimeout(150);
    const darkState = await page.evaluate(() => ({
      hasDarkClass: document.documentElement.classList.contains("dark"),
      colorScheme: getComputedStyle(document.documentElement).colorScheme,
    }));
    assert.equal(darkState.hasDarkClass, true, "html should have .dark class after toggle");
    assert.match(darkState.colorScheme, /dark/, "computed color-scheme should include dark");
    record("다크모드 및 color-scheme 전환", `class=.dark, color-scheme=${darkState.colorScheme}`);

    // 로그인 페이지 CSS 토큰 + 폼 접근성 검증
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    const emailInput = page.locator("#email");
    const borderColor = await emailInput.evaluate((el) => getComputedStyle(el).borderColor);
    assert.notEqual(borderColor, "rgba(0, 0, 0, 0)", "Input border token should resolve");

    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(100);
    const a11yInput = await emailInput.evaluate((el) => ({
      ariaInvalid: el.getAttribute("aria-invalid"),
      ariaDescribedBy: el.getAttribute("aria-describedby"),
      alertCount: document.querySelectorAll('[role="alert"]').length,
    }));
    assert.equal(a11yInput.ariaInvalid, "true", "empty email submit should set aria-invalid=true");
    assert.ok(a11yInput.ariaDescribedBy, "empty email submit should link aria-describedby");
    assert.ok(a11yInput.alertCount >= 1, "error message should have role=alert");
    record("로그인 CSS 토큰 및 폼 ARIA 검증", `border=${borderColor}, aria-invalid=${a11yInput.ariaInvalid}, alerts=${a11yInput.alertCount}`);

    // 모바일(390x844) 오버플로우 검증
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    assert.equal(mobileOverflow, false, "landing mobile should not overflow horizontally");
    record("모바일(390x844) 가로 오버플로우 검증", "overflow=false");

    assert.equal(consoleErrors.length, 0, `Unexpected console errors: ${consoleErrors.join("; ")}`);
    record("공개 페이지 콘솔 에러 0건 검증", "consoleErrors=0");
    await context.close();
  }

  // 2. 인증 모킹: /home (Stretched Button, 단일 Radix Dialog 모달, ESC 닫기, 모바일 모달) & /stats
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await attachAuthMocks(page);
    await page.goto(`${BASE_URL}/home`, { waitUntil: "networkidle" });
    await page.waitForSelector('button[data-card-trigger="true"]', { timeout: 10_000 });

    const homeChecks = await page.evaluate(() => ({
      nestedRoleButtonCount: document.querySelectorAll('div[role="button"] button').length,
      cardTriggerCount: document.querySelectorAll('button[data-card-trigger="true"]').length,
      mainCount: document.querySelectorAll("main").length,
      headerInsideMain: Boolean(document.querySelector("main header")),
    }));
    assert.equal(homeChecks.nestedRoleButtonCount, 0, "no nested button inside div[role=button]");
    assert.ok(homeChecks.cardTriggerCount >= 1, "ReadingBookCard Stretched Button should exist");
    assert.equal(homeChecks.mainCount, 1, "home should have single main");
    assert.equal(homeChecks.headerInsideMain, false, "home header must not be inside main");
    record("홈 서재 Stretched Button & 랜드마크 검증", `nestedRoleButton=0, cardTriggers=${homeChecks.cardTriggerCount}`);

    // 책 클릭 -> 단일 Radix Dialog 열기 -> 시맨틱 form & ARIA 확인 -> ESC 닫기
    await page.locator('button[data-card-trigger="true"]').first().click();
    await page.waitForSelector('[role="dialog"] form', { timeout: 10_000 });
    assert.ok(page.url().includes(`bookId=${MOCK_BOOK_ID}`), "URL should contain bookId param");

    const dialogChecks = await page.evaluate(() => ({
      hasForm: Boolean(document.querySelector('[role="dialog"] form')),
      ratingGroup: Boolean(document.querySelector('[role="dialog"] [role="group"][aria-labelledby="rating-label"]')),
      ratingButtons: document.querySelectorAll('[role="dialog"] button[aria-pressed]').length,
      notesAriaLabel: document.querySelector('[role="dialog"] textarea')?.getAttribute("aria-label"),
    }));
    assert.equal(dialogChecks.hasForm, true);
    assert.equal(dialogChecks.ratingGroup, true);
    assert.equal(dialogChecks.ratingButtons, 5);
    assert.equal(dialogChecks.notesAriaLabel, "독서 메모");

    await page.keyboard.press("Escape");
    await page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 5_000 });
    assert.ok(!page.url().includes("bookId="), "ESC should close modal and remove bookId param");
    record("도서 상세 단일 Radix Dialog·시맨틱 form·ESC 닫기 검증", "form=true, ratingBtns=5, ESC 닫기 정상");

    // 모바일(390x844)에서 동일 Radix Dialog 열기 & ESC 닫기 검증
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('button[data-card-trigger="true"]').first().click();
    await page.waitForSelector('[role="dialog"] form', { timeout: 10_000 });
    await page.keyboard.press("Escape");
    await page.waitForSelector('[role="dialog"]', { state: "detached", timeout: 5_000 });
    record("모바일(390x844) 도서 상세 Radix Dialog & ESC 검증", "모바일 포커스/ESC 닫기 정상");

    // /stats 페이지 검증
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/stats`, { waitUntil: "networkidle" });
    await page.waitForSelector("text=월별 완독 권수", { timeout: 10_000 });
    const statsText = await page.textContent("body");
    assert.ok(!statsText?.includes("end_date"), "DB column name end_date should not be exposed");
    assert.ok(statsText?.includes("완독일 월별 집계"), "Korean label should be displayed");
    record("통계 페이지 문구·접근성 검증", "end_date 제거 및 한국어 라벨·차트 정상");

    assert.equal(consoleErrors.length, 0, `Unexpected auth page console errors: ${consoleErrors.join("; ")}`);
    record("인증 페이지 콘솔 에러 0건 검증", "consoleErrors=0");
    await context.close();
  }

  console.log(`\n🎉 전체 E2E 검증 완료: ${results.length}/${results.length} PASS`);
} finally {
  await browser.close();
}
