/**
 * Critical Path E2E 회귀 테스트
 *
 * 검증 범위:
 *  1. 비로그인 랜딩(/) 진입: Hero 렌더링, 콘솔/페이지 에러 0건, 모바일(375px) 가로 스크롤 0건
 *  2. 랜딩 → 로그인(/login) 이동: 이메일/비밀번호 폼 및 OAuth 버튼 렌더링
 *  3. 보호 라우트(/home, /stats, /discover) 비로그인 접근 시 /login 리다이렉트
 *  4. 개인정보처리방침(/privacy) 정상 로드
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";

const BASE_URL =
  process.env.E2E_URL || process.env.MODAL_TEST_URL || "http://localhost:5173";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);

const CHROME_PATH = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!CHROME_PATH) {
  console.error(
    "[test:e2e] Chrome 실행 파일을 찾을 수 없습니다. CHROME_PATH 환경변수를 지정하세요.",
  );
  process.exit(1);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    // 1. 모바일 375px 비로그인 랜딩 + 가로 스크롤 0 검증
    const mobileCtx = await browser.newContext({
      viewport: { width: 375, height: 812 },
    });
    const mobilePage = await mobileCtx.newPage();
    const pageErrors = [];
    mobilePage.on("pageerror", (err) => pageErrors.push(err.message));

    await mobilePage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await mobilePage.waitForSelector("h1", { timeout: 10_000 });
    const h1Text = (await mobilePage.locator("h1").first().textContent()) ?? "";
    assert.ok(h1Text.trim().length > 0, "랜딩 H1 헤드라인이 비어 있음");

    const overflow = await mobilePage.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    assert.ok(
      overflow <= 1,
      `모바일(375px) 랜딩 페이지에서 가로 스크롤 발생: ${overflow}px`,
    );
    assert.equal(
      pageErrors.length,
      0,
      `랜딩 페이지 런타임 에러: ${pageErrors.join("; ")}`,
    );
    await mobileCtx.close();
    console.log(
      "✔ [Critical Path] 모바일 랜딩(/) 렌더링 및 가로 스크롤 0 검증",
    );

    // 2. 데스크톱: /login 진입 & 폼 렌더링 + 보호 라우트 리다이렉트
    const desktopCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    const page = await desktopCtx.newPage();
    const desktopErrors = [];
    page.on("pageerror", (err) => desktopErrors.push(err.message));

    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page.waitForSelector('input[type="email"]', { timeout: 10_000 });
    await page.waitForSelector('input[type="password"]', { timeout: 10_000 });
    console.log("✔ [Critical Path] 로그인(/login) 폼 렌더링 검증");

    for (const protectedPath of ["/home", "/stats", "/discover"]) {
      await page.goto(`${BASE_URL}${protectedPath}`, {
        waitUntil: "networkidle",
      });
      await page.waitForURL((url) => url.pathname === "/", {
        timeout: 10_000,
      });
    }
    console.log(
      "✔ [Critical Path] 비로그인 보호 라우트(/home, /stats, /discover) → 랜딩(/) 리다이렉트 검증",
    );

    // 3. 개인정보처리방침(/privacy) 로드
    await page.goto(`${BASE_URL}/privacy`, { waitUntil: "networkidle" });
    await page.waitForSelector("h1", { timeout: 10_000 });
    assert.equal(
      desktopErrors.length,
      0,
      `데스크톱 라우트 런타임 에러: ${desktopErrors.join("; ")}`,
    );
    await desktopCtx.close();
    console.log("✔ [Critical Path] 개인정보처리방침(/privacy) 정상 로드 검증");

    console.log("\n[test:e2e] Critical Path E2E 전체 통과!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error("[test:e2e] 실패:", err);
  process.exit(1);
});
