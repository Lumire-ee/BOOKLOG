import { describe, it } from "vitest";
import assert from "node:assert/strict";

import type { EditableUserBookFields } from "@/features/books/detail/lib/types";
import {
  applyCurrentPageChange,
  applyEndDateChange,
  applyStatusChange,
  buildUpdateUserBookPatch,
  calculateProgressValue,
  todayKST,
} from "@/features/books/detail/lib/bookDetailFormRules";

function createForm(
  overrides: Partial<EditableUserBookFields> = {},
): EditableUserBookFields {
  return {
    status: "to_read",
    current_page: null,
    page_count_override: null,
    rating: null,
    notes_md: null,
    start_date: null,
    end_date: null,
    ...overrides,
  };
}

describe("진행률 계산 (calculateProgressValue)", () => {
  it("정상 페이지 비율을 백분율 정수로 반올림하여 반환한다", () => {
    assert.equal(calculateProgressValue(150, 300), 50);
    assert.equal(calculateProgressValue(1, 3), 33);
    assert.equal(calculateProgressValue(2, 3), 67);
    assert.equal(calculateProgressValue(300, 300), 100);
  });

  it("현재 페이지나 전체 페이지가 0, null 또는 음수일 때 0으로 클램핑한다", () => {
    assert.equal(calculateProgressValue(0, 300), 0);
    assert.equal(calculateProgressValue(null, 300), 0);
    assert.equal(calculateProgressValue(-20, 300), 0);
    assert.equal(calculateProgressValue(100, 0), 0);
    assert.equal(calculateProgressValue(100, null), 0);
    assert.equal(calculateProgressValue(100, -10), 0);
    assert.equal(calculateProgressValue(null, null), 0);
  });

  it("현재 페이지가 전체 페이지를 초과해도 100으로 클램핑한다", () => {
    assert.equal(calculateProgressValue(450, 300), 100);
    assert.equal(calculateProgressValue(9999, 120), 100);
  });
});

describe("독서 상태 전환 규칙 (applyStatusChange & applyCurrentPageChange)", () => {
  const today = todayKST();

  it("to_read → reading 전환 시 start_date가 없으면 오늘(KST)로 자동 세팅되고 end_date는 null이 된다", () => {
    const prev = createForm({
      status: "to_read",
      start_date: null,
      end_date: "2026-01-01",
    });

    const next = applyStatusChange(prev, "reading");
    assert.equal(next.status, "reading");
    assert.equal(next.start_date, today);
    assert.equal(next.end_date, null);
  });

  it("to_read → reading 전환 시 기존 start_date가 이미 있으면 덮어쓰지 않는다", () => {
    const prev = createForm({
      status: "to_read",
      start_date: "2025-11-10",
    });

    const next = applyStatusChange(prev, "reading");
    assert.equal(next.status, "reading");
    assert.equal(next.start_date, "2025-11-10");
    assert.equal(next.end_date, null);
  });

  it("reading → completed 전환 시 기존 start_date를 보존하고 end_date를 오늘(KST)로 자동 세팅하며, 총 페이지가 있으면 current_page를 총 페이지에 맞춘다", () => {
    const prev = createForm({
      status: "reading",
      current_page: 120,
      start_date: "2025-12-01",
      end_date: null,
    });

    const nextWithTotal = applyStatusChange(prev, "completed", 400);
    assert.equal(nextWithTotal.status, "completed");
    assert.equal(nextWithTotal.start_date, "2025-12-01");
    assert.equal(nextWithTotal.end_date, today);
    assert.equal(nextWithTotal.current_page, 400);

    const nextWithoutTotal = applyStatusChange(prev, "completed", null);
    assert.equal(nextWithoutTotal.status, "completed");
    assert.equal(nextWithoutTotal.current_page, 120);
  });

  it("to_read → quit 전환 시 start_date와 end_date가 모두 비어 있으면 오늘(KST)로 보장된다", () => {
    const prev = createForm({
      status: "to_read",
      start_date: null,
      end_date: null,
    });

    const next = applyStatusChange(prev, "quit");
    assert.equal(next.status, "quit");
    assert.equal(next.start_date, today);
    assert.equal(next.end_date, today);
  });

  it("completed → to_read 전환 시 end_date가 null로 초기화된다", () => {
    const prev = createForm({
      status: "completed",
      start_date: "2025-12-01",
      end_date: "2025-12-20",
    });

    const next = applyStatusChange(prev, "to_read");
    assert.equal(next.status, "to_read");
    assert.equal(next.end_date, null);
  });

  it("applyCurrentPageChange: 1페이지 이상 입력 시 reading 전환, 전체 페이지 도달 시 completed 및 날짜 자동 처리", () => {
    const initial = createForm({ status: "to_read" });

    // 1) 1페이지 이상 입력 -> reading + start_date 자동 세팅
    const readingState = applyCurrentPageChange(initial, 25, 320);
    assert.equal(readingState.status, "reading");
    assert.equal(readingState.current_page, 25);
    assert.equal(readingState.start_date, today);
    assert.equal(readingState.end_date, null);

    // 2) 전체 페이지 도달 -> completed + end_date 자동 세팅
    const completedState = applyCurrentPageChange(readingState, 320, 320);
    assert.equal(completedState.status, "completed");
    assert.equal(completedState.current_page, 320);
    assert.equal(completedState.start_date, today);
    assert.equal(completedState.end_date, today);

    // 3) 완독 상태에서 전체 페이지 미만으로 하향 -> reading 복귀 + end_date 초기화
    const revertedState = applyCurrentPageChange(completedState, 200, 320);
    assert.equal(revertedState.status, "reading");
    assert.equal(revertedState.current_page, 200);
    assert.equal(revertedState.end_date, null);
  });

  it("applyEndDateChange: 종료일 입력 시 완독으로 전환하고 빈 시작일·읽은 페이지를 동기화한다", () => {
    const prev = createForm({
      status: "reading",
      current_page: 120,
      start_date: null,
      end_date: null,
    });

    const next = applyEndDateChange(prev, "2026-11-20", 350);
    assert.equal(next.status, "completed");
    assert.equal(next.start_date, "2026-11-20");
    assert.equal(next.end_date, "2026-11-20");
    assert.equal(next.current_page, 350);
  });

  it("applyEndDateChange: 중단(quit) 상태에서 종료일을 수정하면 quit 상태를 유지한다", () => {
    const prev = createForm({
      status: "quit",
      current_page: 80,
      start_date: "2026-11-01",
      end_date: "2026-11-10",
    });

    const next = applyEndDateChange(prev, "2026-11-15", 350);
    assert.equal(next.status, "quit");
    assert.equal(next.end_date, "2026-11-15");
    assert.equal(next.current_page, 80);
  });

  it("applyEndDateChange: 종료일을 비우면 end_date만 null로 초기화한다", () => {
    const prev = createForm({
      status: "completed",
      start_date: "2026-11-01",
      end_date: "2026-11-10",
    });

    const next = applyEndDateChange(prev, "", 350);
    assert.equal(next.end_date, null);
    assert.equal(next.status, "completed");
  });
});

describe("변경분 패치 생성 (buildUpdateUserBookPatch)", () => {
  it("변경된 필드가 없으면 빈 패치 객체를 반환한다", () => {
    const initial = createForm({
      status: "reading",
      current_page: 120,
      rating: 4,
      notes_md: "재미있는 전개",
      start_date: "2026-01-10",
    });
    const form = { ...initial };

    const patch = buildUpdateUserBookPatch(form, initial);
    assert.deepEqual(patch, {});
  });

  it("변경된 필드만 정확히 diff로 추출하고 미변경 필드는 패치 키에 포함하지 않는다", () => {
    const initial = createForm({
      status: "reading",
      current_page: 120,
      page_count_override: 350,
      rating: 4,
      notes_md: "초기 메모",
      start_date: "2026-01-10",
      end_date: null,
    });
    const form = createForm({
      ...initial,
      status: "completed",
      current_page: 350,
      end_date: "2026-01-20",
    });

    const patch = buildUpdateUserBookPatch(form, initial);

    assert.deepEqual(patch, {
      status: "completed",
      current_page: 350,
      end_date: "2026-01-20",
    });
    assert.equal("rating" in patch, false);
    assert.equal("notes_md" in patch, false);
    assert.equal("start_date" in patch, false);
    assert.equal("page_count_override" in patch, false);
  });

  it("notes_md가 null/undefined와 공백 문자열 사이에서 오갈 때는 미변경으로 간주하고, 실제 삭제 시 null 패치를 생성한다", () => {
    const initialNull = createForm({ notes_md: null });
    const initialUndefined = createForm({
      notes_md: undefined as unknown as null,
    });
    const formWhitespace = createForm({ notes_md: "   \n  " });
    assert.deepEqual(buildUpdateUserBookPatch(formWhitespace, initialNull), {});
    assert.deepEqual(
      buildUpdateUserBookPatch(formWhitespace, initialUndefined),
      {},
    );

    const initialFilled = createForm({ notes_md: "기록 있음" });
    const formCleared = createForm({ notes_md: "   " });
    assert.deepEqual(buildUpdateUserBookPatch(formCleared, initialFilled), {
      notes_md: null,
    });
  });
});
