import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import {
  createSampleUserBook,
  installBookLogMocks,
} from "../helpers/mockBackend";
import {
  getTestAccountCredentials,
  loginWithRealAccount,
} from "../helpers/testAccount";

const SNAPSHOT_DIR = path.resolve(process.cwd(), "tests/e2e/__snapshots__");
const HAS_BASELINE_SNAPSHOTS =
  fs.existsSync(SNAPSHOT_DIR) &&
  fs
    .readdirSync(SNAPSHOT_DIR, { recursive: true })
    .some((f) => String(f).endsWith(".png"));

const SHOULD_COMPARE_SNAPSHOT =
  process.env.UPDATE_SNAPSHOTS === "1" ||
  (process.env.CI === "true" && HAS_BASELINE_SNAPSHOTS);

test.describe("시각적 회귀 테스트 — 빈 초기 화면 스냅샷 · 모달 레이아웃 · 뷰포트 전환", () => {
  test("1. 데이터 없는 초기 화면(Empty State) 시각적 회귀 및 스냅샷 검사 (/home · /stats)", async ({
    page,
  }) => {
    const { hasRealAccount } = getTestAccountCredentials();

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    if (hasRealAccount) {
      // setup-reset 직후 실제 테스트 계정(데이터 0건)으로 로그인해 빈 화면 검증
      await loginWithRealAccount(page);
    } else {
      await installBookLogMocks(page, {
        initialBooks: [],
        authenticated: true,
      });
    }

    const viewports = [
      { label: "desktop", width: 1280, height: 800 },
      { label: "mobile", width: 375, height: 812 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // 초기 빈 홈 화면
      await page.goto("/home");
      await expect(
        page.getByRole("heading", { name: "나의 독서", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "나의 서재", exact: true }),
      ).toBeVisible();
      await expect(page.getByText("읽고 있는 책이 없습니다.")).toBeVisible();
      await expect(
        page.getByText("읽을 책 / 다 읽은 책이 없습니다."),
      ).toBeVisible();

      const homeOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(homeOverflow).toBeLessThanOrEqual(1);

      if (SHOULD_COMPARE_SNAPSHOT) {
        await expect(page).toHaveScreenshot(`empty-home-${vp.label}.png`, {
          fullPage: true,
        });
      }

      // 초기 빈 통계 화면 (기본 탭: 독서 여권)
      await page.goto("/stats");
      await expect(page.getByRole("tab", { name: "독서 여권" })).toBeVisible();
      await expect(page.getByText("PASSPORT")).toBeVisible();

      const statsOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(statsOverflow).toBeLessThanOrEqual(1);

      if (SHOULD_COMPARE_SNAPSHOT) {
        await expect(page).toHaveScreenshot(`empty-stats-${vp.label}.png`, {
          fullPage: true,
        });
      }
    }

    expect(pageErrors).toEqual([]);
  });

  test("2. 도서 상세 모달 레이아웃 회귀 (PC 사이드 피크 / Mobile 풀스크린)", async ({
    page,
  }) => {
    const sample = createSampleUserBook();
    await installBookLogMocks(page, {
      initialBooks: [sample],
      authenticated: true,
    });

    const viewports = [
      { label: "desktop", width: 1280, height: 800 },
      { label: "mobile", width: 375, height: 812 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(`/home?bookId=${sample.id}`);

      const dialog = page.getByLabel("책 상세 정보");
      await expect(dialog).toBeVisible();
      await page.waitForTimeout(380);

      const metrics = await dialog.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        return {
          left: rect.left,
          right: rect.right,
          scrollOverflow: el.scrollWidth - el.clientWidth,
          docOverflow:
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        };
      });

      expect(metrics.left, `${vp.label} 모달 좌측 경계`).toBeGreaterThanOrEqual(
        -1,
      );
      expect(metrics.right, `${vp.label} 모달 우측 경계`).toBeLessThanOrEqual(
        vp.width + 1,
      );
      expect(
        metrics.scrollOverflow,
        `${vp.label} 모달 내부 가로 오버플로우`,
      ).toBeLessThanOrEqual(2);
      expect(
        metrics.docOverflow,
        `${vp.label} 문서 가로 오버플로우`,
      ).toBeLessThanOrEqual(1);

      if (SHOULD_COMPARE_SNAPSHOT) {
        await expect(dialog).toHaveScreenshot(
          `book-detail-modal-${vp.label}.png`,
        );
      }
    }
  });

  test("3. 데스크톱 ↔ 모바일 뷰포트 전환 시 레이아웃 깨짐 및 검색 UI 전환 검사", async ({
    page,
  }) => {
    const sample = createSampleUserBook();
    await installBookLogMocks(page, {
      initialBooks: [sample],
      authenticated: true,
    });

    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    for (const routePath of ["/home", "/discover", "/stats"]) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(routePath);
      await expect(page.locator("main").first()).toBeVisible();

      if (routePath === "/home") {
        await expect(page.locator("#book-search-input")).toBeVisible();
      }

      const desktopOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(
        desktopOverflow,
        `Desktop ${routePath} 가로 오버플로우`,
      ).toBeLessThanOrEqual(1);

      await page.setViewportSize({ width: 375, height: 812 });
      const mobileOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(
        mobileOverflow,
        `Mobile ${routePath} 가로 오버플로우`,
      ).toBeLessThanOrEqual(1);

      if (routePath === "/home") {
        await expect(
          page.getByRole("link", { name: "도서 검색" }),
        ).toBeVisible();
      }
    }

    expect(pageErrors).toEqual([]);
  });
});
