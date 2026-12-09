import fs from "node:fs";
import dotenv from "dotenv";
import { defineConfig } from "@playwright/test";

dotenv.config({ path: ".env.local" });
dotenv.config();

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter((candidate): candidate is string => Boolean(candidate));

const executablePath = CHROME_CANDIDATES.find((candidate) =>
  fs.existsSync(candidate),
);

const BASE_URL =
  process.env.E2E_URL || process.env.MODAL_TEST_URL || "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./tests/e2e",
  snapshotPathTemplate: "{testDir}/__snapshots__/{testFilePath}/{arg}{ext}",
  timeout: 30_000,
  expect: {
    timeout: 10_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.02,
      animations: "disabled",
    },
  },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    headless: true,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    },
  },
  projects: [
    // 1단계: 테스트 계정 기존 데이터 초기화 (0건 상태 보장)
    {
      name: "setup-reset",
      testMatch: /setup\/reset-account\.setup\.ts$/,
    },
    // 2단계: 빈 화면 스냅샷 + 모달 레이아웃 + 뷰포트 전환 시각적 회귀 테스트
    {
      name: "visual-regression",
      dependencies: ["setup-reset"],
      testMatch: /visual\/.*\.spec\.ts$/,
    },
    // 3단계: 실제 CRUD(검색·등록·수정·삭제) 및 권한 차단 기능적 E2E
    {
      name: "functional-e2e",
      dependencies: ["visual-regression"],
      testMatch: /functional\/.*\.spec\.ts$/,
      use: {
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: process.env.E2E_SKIP_WEBSERVER
    ? undefined
    : {
        cwd: "./apps/web",
        command:
          "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5173 --strictPort",
        url: "http://127.0.0.1:5173",
        reuseExistingServer: !process.env.CI,
        timeout: 30_000,
      },
});
