/**
 * 도서 상세 모달(BookDetailModalHost / BookDetailModalContent / BookDetailForm) 전용 회귀 테스트
 *
 * 실행 조건:
 *   - 도서 상세 모달 UI, 폼(Input/Select/DatePicker/Rating/Notes), API 응답 명세(이미지·제목·저자·출판사 등) 변경 시 실행
 *   - 실행 명령: npm run test:modal
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";

const BASE_URL = process.env.MODAL_TEST_URL || "http://localhost:5173";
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
    "[test:modal] Chrome 실행 파일을 찾을 수 없습니다. CHROME_PATH 환경변수를 지정하세요.",
  );
  process.exit(1);
}

// 1x1 PNG (표지 로드 성공 시뮬레이션용)
const MOCK_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

const MOCK_USER_ID = "00000000-0000-0000-0000-000000000001";
const MOCK_USER_BOOK_ID = "00000000-0000-0000-0000-000000000099";

const MOCK_SESSION = {
  access_token: "mock-modal-test-access-token",
  token_type: "bearer",
  expires_in: 86400,
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  refresh_token: "mock-modal-test-refresh-token",
  user: {
    id: MOCK_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email: "modal-tester@booklog.local",
    email_confirmed_at: "2026-01-01T00:00:00.000Z",
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: { full_name: "모달테스터" },
    created_at: "2026-01-01T00:00:00.000Z",
  },
};

/** 1. 디바이스 프로필 (PC / Android / iOS) */
const DEVICE_PROFILES = [
  {
    name: "PC_Desktop",
    isMobile: false,
    viewport: { width: 1280, height: 854 },
    hasTouch: false,
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  },
  {
    name: "Mobile_AOS",
    isMobile: true,
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  },
  {
    name: "Mobile_iOS",
    isMobile: true,
    viewport: { width: 375, height: 667 },
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  },
];

/** 2. API 응답 명세 변형 시나리오 */
const BOOK_SCENARIOS = [
  {
    name: "long_metadata",
    description: "긴 제목(공백없는 영문 토큰 포함)·긴 저자·긴 출판사·장문 메모",
    data: {
      id: MOCK_USER_BOOK_ID,
      user_id: MOCK_USER_ID,
      book_id: "book-long",
      folder_id: null,
      status: "reading",
      start_date: "2026-09-01",
      end_date: null,
      current_page: 128,
      rating: 4,
      notes_md:
        "긴 메모 테스트입니다. ".repeat(12) +
        "VeryLongUnbrokenNoteTokenForOverflowCheck1234567890",
      created_at: "2026-09-01T00:00:00.000Z",
      page_count_override: 400,
      book: {
        id: "book-long",
        isbn: "9788936434120",
        title:
          "휴먼카인드(리커버 특별판) (감춰진 인간 본성에서 찾은 희망의 연대기) VeryLongUnbrokenSubtitleToken123456789",
        author: "뤼트허르 브레흐만, 조은영, 홍길동, 김철수, 이영희",
        thumbnail: "https://search1.kakaocdn.net/thumb/mock-long-cover.jpg",
        publisher: "인플루엔셜 출판사 아주긴출판사이름테스트그룹",
        page_count: 580,
        created_at: "2026-09-01T00:00:00.000Z",
      },
    },
  },
  {
    name: "missing_optional_fields",
    description: "이미지·출판사·페이지·평점·날짜 null 누락 케이스",
    data: {
      id: MOCK_USER_BOOK_ID,
      user_id: MOCK_USER_ID,
      book_id: "book-null",
      folder_id: null,
      status: "to_read",
      start_date: null,
      end_date: null,
      current_page: null,
      rating: null,
      notes_md: null,
      created_at: "2026-09-01T00:00:00.000Z",
      page_count_override: null,
      book: {
        id: "book-null",
        isbn: null,
        title: "표지 없는 테스트 도서",
        author: "작자 미상",
        thumbnail: null,
        publisher: null,
        page_count: null,
        created_at: "2026-09-01T00:00:00.000Z",
      },
    },
  },
  {
    name: "short_standard",
    description: "단문 1줄 제목 + 정상 표지 표준 케이스",
    data: {
      id: MOCK_USER_BOOK_ID,
      user_id: MOCK_USER_ID,
      book_id: "book-short",
      folder_id: null,
      status: "reading",
      start_date: "2026-10-01",
      end_date: null,
      current_page: 50,
      rating: 3,
      notes_md: "짧은 메모",
      created_at: "2026-10-01T00:00:00.000Z",
      page_count_override: null,
      book: {
        id: "book-short",
        isbn: "9788937460777",
        title: "1984",
        author: "조지 오웰",
        thumbnail: "https://search1.kakaocdn.net/thumb/mock-short-cover.jpg",
        publisher: "민음사",
        page_count: 420,
        created_at: "2026-10-01T00:00:00.000Z",
      },
    },
  },
];

async function installMocks(page, initialBookDetail) {
  let currentDetail = structuredClone(initialBookDetail);
  const patchPayloads = [];

  await page.addInitScript((session) => {
    window.localStorage.setItem(
      "sb-uknebdjdvafxlpzrnlrh-auth-token",
      JSON.stringify(session),
    );
  }, MOCK_SESSION);

  await page.route("**/auth/v1/user**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MOCK_SESSION.user),
    }),
  );

  await page.route("**/rest/v1/user_books**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([currentDetail]),
    }),
  );

  await page.route("**/rest/v1/library_folders**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    }),
  );

  await page.route("**/rest/v1/profiles**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ user_id: MOCK_USER_ID, nickname: "모달테스터" }),
    }),
  );

  await page.route("**/api/thumb**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: MOCK_PNG_BUFFER,
    }),
  );

  await page.route(
    `**/api/user-books/${MOCK_USER_BOOK_ID}**`,
    async (route) => {
      const method = route.request().method();
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(currentDetail),
        });
      }
      if (method === "PATCH") {
        const body = route.request().postDataJSON() ?? {};
        patchPayloads.push(body);
        currentDetail = { ...currentDetail, ...body };
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(currentDetail),
        });
      }
      return route.continue();
    },
  );

  return {
    getPatchPayloads: () => patchPayloads,
  };
}

async function assertLayoutAndAlignment(page, profile, scenario) {
  const result = await page.evaluate((isMobile) => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return { error: "Dialog element not found" };

    const dialogRect = dialog.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const docOverflowX = document.documentElement.scrollWidth - vw;
    const dialogOverflowX = dialog.scrollWidth - dialog.clientWidth;

    const closeBtn = dialog.querySelector('[data-slot="dialog-close"]');
    const closeBtnVisible = closeBtn
      ? closeBtn.getBoundingClientRect().width > 0
      : false;
    const collapseBtnVisible =
      (dialog
        .querySelector('[data-slot="dialog-collapse"]')
        ?.getBoundingClientRect().width ?? 0) > 0;
    const deleteBtnVisible =
      (dialog
        .querySelector('[data-slot="dialog-delete"]')
        ?.getBoundingClientRect().width ?? 0) > 0;
    const expandBtnVisible =
      (dialog
        .querySelector('[data-slot="dialog-expand"]')
        ?.getBoundingClientRect().width ?? 0) > 0;
    const mobileHeader = dialog.querySelector("header");
    const mobileHeaderVisible = mobileHeader
      ? getComputedStyle(mobileHeader).display !== "none"
      : false;

    // 책 헤더 (표지 + 제목/저자/출판사)
    const headerRow = dialog.querySelector(".flex.min-w-0.items-center");
    const coverEl = headerRow?.firstElementChild;
    const textWrapEl = headerRow?.children?.[1];
    const titleEl = textWrapEl?.querySelector("p");

    const coverRect = coverEl?.getBoundingClientRect() ?? null;
    const textRect = textWrapEl?.getBoundingClientRect() ?? null;
    const titleRect = titleEl?.getBoundingClientRect() ?? null;
    const closeRect = closeBtnVisible ? closeBtn.getBoundingClientRect() : null;

    // 모달 내부 주요 요소 경계 검사
    const targets = [
      { label: "title", el: titleEl },
      { label: "form", el: dialog.querySelector("form") },
      { label: "status", el: dialog.querySelector("#status") },
      { label: "current-page", el: dialog.querySelector("#current-page") },
      { label: "page-count", el: dialog.querySelector("#page-count") },
      {
        label: "progressbar",
        el: dialog.querySelector('[role="progressbar"]'),
      },
      { label: "start-date", el: dialog.querySelector("#start-date") },
      { label: "end-date", el: dialog.querySelector("#end-date") },
      { label: "notes", el: dialog.querySelector("#book-detail-notes") },
    ];

    const outOfDialog = [];
    for (const item of targets) {
      if (!item.el) continue;
      const r = item.el.getBoundingClientRect();
      if (r.right > dialogRect.right + 1.5 || r.left < dialogRect.left - 1.5) {
        outOfDialog.push({
          label: item.label,
          left: Math.round(r.left),
          right: Math.round(r.right),
          dialogLeft: Math.round(dialogRect.left),
          dialogRight: Math.round(dialogRect.right),
        });
      }
    }

    // 폼 각 행의 라벨-컨트롤 가로 겹침 검사
    const formRows = Array.from(dialog.querySelectorAll("form > div"));
    const rowOverlaps = [];
    for (const row of formRows) {
      const labelEl = row.querySelector("label, span");
      const controlEl = row.querySelector(
        "button, input, textarea, [role='progressbar']",
      );
      if (
        !labelEl ||
        !controlEl ||
        controlEl.contains(labelEl) ||
        labelEl.contains(controlEl)
      ) {
        continue;
      }
      const lr = labelEl.getBoundingClientRect();
      const cr = controlEl.getBoundingClientRect();
      // 같은 줄에 배치된 행에서만 가로 겹침 확인
      const sameRow = Math.abs(lr.top - cr.top) < 24;
      if (sameRow && lr.right > cr.left + 2) {
        rowOverlaps.push({
          label: labelEl.textContent?.trim(),
          labelRight: Math.round(lr.right),
          controlLeft: Math.round(cr.left),
        });
      }
    }

    // iOS/모바일 입력 필드 폰트 크기 (>= 16px 자동 줌 방지)
    const inputFontSizes = [
      dialog.querySelector("#current-page"),
      dialog.querySelector("#page-count"),
      dialog.querySelector("#book-detail-notes"),
    ]
      .filter(Boolean)
      .map((el) => ({
        id: el.id,
        fontSize: parseFloat(getComputedStyle(el).fontSize),
      }));

    return {
      vw,
      vh,
      dialogRect: {
        left: dialogRect.left,
        right: dialogRect.right,
        top: dialogRect.top,
        bottom: dialogRect.bottom,
        width: dialogRect.width,
        height: dialogRect.height,
      },
      docOverflowX,
      dialogOverflowX,
      closeBtnVisible,
      collapseBtnVisible,
      deleteBtnVisible,
      expandBtnVisible,
      mobileHeaderVisible,
      coverRect: coverRect
        ? {
            left: coverRect.left,
            right: coverRect.right,
            top: coverRect.top,
            bottom: coverRect.bottom,
            centerY: (coverRect.top + coverRect.bottom) / 2,
          }
        : null,
      textRect: textRect
        ? {
            left: textRect.left,
            right: textRect.right,
            top: textRect.top,
            bottom: textRect.bottom,
            centerY: (textRect.top + textRect.bottom) / 2,
          }
        : null,
      titleRect: titleRect
        ? { top: titleRect.top, right: titleRect.right }
        : null,
      closeRect: closeRect
        ? { left: closeRect.left, bottom: closeRect.bottom }
        : null,
      outOfDialog,
      rowOverlaps,
      inputFontSizes,
      isMobile,
    };
  }, profile.isMobile);

  assert.ok(!result.error, result.error);

  // 1) 뷰포트 & 모달 가로 넘침 0
  assert.ok(
    result.docOverflowX <= 1,
    `[${profile.name}/${scenario.name}] 문서 가로 넘침 발생: +${result.docOverflowX}px`,
  );
  assert.ok(
    result.dialogOverflowX <= 1,
    `[${profile.name}/${scenario.name}] 모달 내부 가로 넘침 발생: +${result.dialogOverflowX}px`,
  );
  assert.equal(
    result.outOfDialog.length,
    0,
    `[${profile.name}/${scenario.name}] 모달 바깥으로 돌출된 요소: ${JSON.stringify(result.outOfDialog)}`,
  );

  // 2) PC vs Mobile 레이아웃 전환 검증
  if (profile.isMobile) {
    assert.ok(
      Math.abs(result.dialogRect.width - result.vw) <= 2,
      `[${profile.name}] 모바일 모달이 전체 폭이 아님: ${result.dialogRect.width} vs ${result.vw}`,
    );
    assert.equal(
      result.mobileHeaderVisible,
      true,
      `[${profile.name}] 모바일 상단 뒤로가기 헤더가 보여야 함`,
    );
    assert.equal(
      result.closeBtnVisible,
      false,
      `[${profile.name}] 모바일에서는 데스크톱 X 버튼이 숨겨져야 함`,
    );
    for (const field of result.inputFontSizes) {
      assert.ok(
        field.fontSize >= 16,
        `[${profile.name}] ${field.id} 폰트 크기(${field.fontSize}px)가 16px 미만(iOS 자동 줌 위험)`,
      );
    }
  } else {
    assert.ok(
      result.dialogRect.width <= 690 &&
        Math.abs(result.dialogRect.right - result.vw) <= 2 &&
        Math.abs(result.dialogRect.height - result.vh) <= 2 &&
        result.dialogRect.top >= -1,
      `[${profile.name}] PC 우측 사이드바 크기/도킹 위치 이상: ${JSON.stringify(result.dialogRect)}`,
    );
    assert.equal(
      result.closeBtnVisible,
      true,
      `[${profile.name}] PC에서는 우측 상단 X 닫기 버튼이 보여야 함`,
    );
    assert.equal(
      result.collapseBtnVisible &&
        result.deleteBtnVisible &&
        result.expandBtnVisible,
      true,
      `[${profile.name}] PC 상단 바 CTA 버튼(>>, 삭제, 넓게 보기)이 모두 보여야 함`,
    );
    assert.equal(
      result.mobileHeaderVisible,
      false,
      `[${profile.name}] PC에서는 모바일 헤더가 숨겨져야 함`,
    );
    if (result.titleRect && result.closeRect) {
      assert.ok(
        result.titleRect.top >= result.closeRect.bottom - 1,
        `[${profile.name}/${scenario.name}] 책 제목(top=${result.titleRect.top})이 상단 액션 바(bottom=${result.closeRect.bottom})와 겹침`,
      );
    }
  }

  // 3) 썸네일 ↔ 우측 텍스트 정렬 및 폼 행 정렬 검증
  assert.ok(result.coverRect && result.textRect, "표지/텍스트 영역 미발견");
  assert.ok(
    result.textRect.left >= result.coverRect.right - 1,
    `[${profile.name}/${scenario.name}] 텍스트가 썸네일과 가로 겹침`,
  );
  const verticalCenterDiff = Math.abs(
    result.coverRect.centerY - result.textRect.centerY,
  );
  assert.ok(
    verticalCenterDiff <= 14,
    `[${profile.name}/${scenario.name}] 썸네일과 우측 텍스트 수직 중심 어긋남: ${verticalCenterDiff.toFixed(1)}px`,
  );
  assert.equal(
    result.rowOverlaps.length,
    0,
    `[${profile.name}/${scenario.name}] 폼 라벨-컨트롤 겹침: ${JSON.stringify(result.rowOverlaps)}`,
  );
}

async function assertFieldInteractions(page, profile, getPatchPayloads) {
  const vw = profile.viewport.width;
  const vh = profile.viewport.height;

  // 1) 상태 Select Dropdown 열림 + 화면 경계 내 위치 + '완독' 선택 + Undo 토스트
  await page.locator("#status").click();
  const listbox = page.locator('[role="listbox"]');
  await listbox.waitFor({ state: "visible", timeout: 4000 });
  const listBoxRect = await listbox.boundingBox();
  assert.ok(listBoxRect, `[${profile.name}] 상태 드롭다운 boundingBox 없음`);
  assert.ok(
    listBoxRect.x >= -1 &&
      listBoxRect.x + listBoxRect.width <= vw + 1 &&
      listBoxRect.y >= -1 &&
      listBoxRect.y + listBoxRect.height <= vh + 1,
    `[${profile.name}] 상태 드롭다운이 화면 경계 바깥으로 벗어남: ${JSON.stringify(listBoxRect)} (vw=${vw}, vh=${vh})`,
  );
  await page.locator('[role="option"]', { hasText: "완독" }).click();
  await listbox.waitFor({ state: "hidden", timeout: 3000 });

  // 완독 Undo 토스트 표시 확인
  const undoButton = page.locator("[data-sonner-toaster] button", {
    hasText: "되돌리기",
  });
  await undoButton.waitFor({ state: "visible", timeout: 4000 });
  await undoButton.click();

  // 2) 페이지 입력 & 진행률 실시간 반영
  const currentPageInput = page.locator("#current-page");
  await currentPageInput.fill("200");
  await currentPageInput.blur();
  const progressBar = page.locator('[role="dialog"] [role="progressbar"]');
  await progressBar.waitFor({ state: "visible" });

  // 3) 별점 클릭 (4번째 별)
  const starButtons = page.locator(
    '[role="dialog"] button[aria-label*="평점"], [role="dialog"] button[aria-pressed]',
  );
  if ((await starButtons.count()) >= 4) {
    await starButtons.nth(3).click();
  }

  // 4) 시작일 DatePicker Popover 열림 + 화면 경계 내 위치 확인 + 닫기
  const startDateBtn = page.locator("#start-date");
  await startDateBtn.scrollIntoViewIfNeeded();
  await startDateBtn.click();
  const calendarPopover = page.locator('[data-slot="popover-content"]');
  await calendarPopover.waitFor({ state: "visible", timeout: 4000 });
  const popRect = await calendarPopover.boundingBox();
  assert.ok(popRect, `[${profile.name}] 날짜 Popover boundingBox 없음`);
  assert.ok(
    popRect.x >= -1 &&
      popRect.x + popRect.width <= vw + 1 &&
      popRect.y >= -1 &&
      popRect.y + popRect.height <= vh + 1,
    `[${profile.name}] 날짜 Popover가 화면 경계 바깥으로 벗어남: ${JSON.stringify(popRect)} (vw=${vw}, vh=${vh})`,
  );
  await page.keyboard.press("Escape");
  await calendarPopover.waitFor({ state: "hidden", timeout: 3000 });

  // 5) 메모 textarea 입력 후 모달 폭 유지 & 디바운스 자동저장 PATCH 확인
  const notesTextarea = page.locator("#book-detail-notes");
  await notesTextarea.scrollIntoViewIfNeeded();
  await notesTextarea.fill("자동저장 테스트 메모 업데이트");
  await page.waitForTimeout(900);
  assert.ok(
    getPatchPayloads().length >= 1,
    `[${profile.name}] 폼 변경 후 PATCH 자동저장이 호출되지 않음`,
  );

  // 5-1) 독서 정보 접기/펼치기 토글 확인 (메모 집중 모드)
  const metaToggle = page.locator('[data-slot="meta-toggle"]');
  await metaToggle.click();
  await page.locator("#status").waitFor({ state: "hidden", timeout: 3000 });
  await metaToggle.click();
  await page.locator("#status").waitFor({ state: "visible", timeout: 3000 });

  // 5-2) PC 확장 토글 확인 (넓게 보기 ↔ 기본 크기, 가로 넘침 0)
  if (!profile.isMobile) {
    const expandBtn = page.locator('[data-slot="dialog-expand"]');
    const beforeBox = await page.locator('[role="dialog"]').boundingBox();
    await expandBtn.click();
    await page.waitForTimeout(250);
    const expandedBox = await page.locator('[role="dialog"]').boundingBox();
    assert.ok(
      beforeBox && expandedBox && expandedBox.width > beforeBox.width + 100,
      `[${profile.name}] 넓게 보기 클릭 후 모달 폭이 확장되지 않음: ${beforeBox?.width} -> ${expandedBox?.width}`,
    );
    const expandedOverflow = await page.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      return dialog ? dialog.scrollWidth - dialog.clientWidth : 999;
    });
    assert.ok(
      expandedOverflow <= 1,
      `[${profile.name}] 확장 상태에서 모달 가로 넘침 발생: +${expandedOverflow}px`,
    );
    await expandBtn.click();
    await page.waitForTimeout(250);
  }

  // 6) 모달 닫기 동작 (PC: X 버튼 / Mobile: 뒤로가기 버튼)
  if (profile.isMobile) {
    await page.locator('[role="dialog"] header button').first().click();
  } else {
    await page.locator('[data-slot="dialog-close"]').click();
  }
  await page
    .locator('[role="dialog"]')
    .waitFor({ state: "hidden", timeout: 4000 });
  assert.ok(
    !page.url().includes("bookId="),
    `[${profile.name}] 모달 닫힘 후 URL에서 bookId 쿼리가 제거되지 않음: ${page.url()}`,
  );
}

async function run() {
  // 개발/프리뷰 서버 응답 확인
  try {
    const ping = await fetch(BASE_URL);
    if (!ping.ok) throw new Error(`HTTP ${ping.status}`);
  } catch (err) {
    console.error(
      `[test:modal] ${BASE_URL} 서버에 연결할 수 없습니다. 먼저 'npm run dev -- --port 5173'을 실행하세요.`,
      err instanceof Error ? err.message : err,
    );
    process.exit(1);
  }

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--no-sandbox"],
  });

  let passed = 0;
  let failed = 0;

  try {
    for (const profile of DEVICE_PROFILES) {
      for (const scenario of BOOK_SCENARIOS) {
        const testName = `${profile.name} × ${scenario.name}`;
        const context = await browser.newContext({
          viewport: profile.viewport,
          isMobile: profile.isMobile,
          hasTouch: profile.hasTouch,
          userAgent: profile.userAgent,
        });
        const page = await context.newPage();
        const consoleErrors = [];
        const pageErrors = [];

        page.on("console", (msg) => {
          if (msg.type() === "error") consoleErrors.push(msg.text());
        });
        page.on("pageerror", (err) => pageErrors.push(err.message));

        try {
          const { getPatchPayloads } = await installMocks(page, scenario.data);
          await page.goto(`${BASE_URL}/home?bookId=${MOCK_USER_BOOK_ID}`, {
            waitUntil: "networkidle",
          });
          await page.locator('[role="dialog"]').waitFor({
            state: "visible",
            timeout: 8000,
          });
          await page.locator("#status").waitFor({
            state: "visible",
            timeout: 8000,
          });

          await assertLayoutAndAlignment(page, profile, scenario);

          // 각 디바이스별 long_metadata 시나리오에서 전체 폼 인터랙션·포털 경계·닫기까지 검증
          if (scenario.name === "long_metadata") {
            await assertFieldInteractions(page, profile, getPatchPayloads);
          }

          assert.equal(
            consoleErrors.length,
            0,
            `[${testName}] 콘솔 에러 발생: ${consoleErrors.join(" | ")}`,
          );
          assert.equal(
            pageErrors.length,
            0,
            `[${testName}] 페이지 런타임 예외 발생: ${pageErrors.join(" | ")}`,
          );

          console.log(`  PASS  ${testName} (${scenario.description})`);
          passed += 1;
        } catch (err) {
          console.error(`  FAIL  ${testName}`);
          console.error("       ", err instanceof Error ? err.message : err);
          failed += 1;
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\n[test:modal] 완료: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

run();
