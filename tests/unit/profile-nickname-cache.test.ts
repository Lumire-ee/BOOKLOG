// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearProfileNicknameCache,
  pruneOtherProfileNicknameCache,
  readCachedProfileNickname,
  writeCachedProfileNickname,
} from "@/features/profile/lib/profileNicknameCache";

const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

describe("profileNicknameCache (SWR 영속 캐시 및 계정 전환·로그아웃 격리)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("동일 유저로 저장한 문자열 닉네임을 즉시 읽을 수 있다", () => {
    writeCachedProfileNickname("user-a", "북로그유저");

    expect(readCachedProfileNickname("user-a")).toBe("북로그유저");
  });

  it("닉네임이 null인 경우도 유효한 캐시 값으로 보존하고 undefined와 구분한다", () => {
    expect(readCachedProfileNickname("user-a")).toBeUndefined();

    writeCachedProfileNickname("user-a", null);

    expect(readCachedProfileNickname("user-a")).toBeNull();
  });

  it("TTL(7일)이 지난 캐시는 만료 처리하고 삭제한다", () => {
    vi.useFakeTimers();
    const baseTime = new Date("2026-01-01T00:00:00.000Z").getTime();
    vi.setSystemTime(baseTime);

    writeCachedProfileNickname("user-a", "만료테스트");
    expect(readCachedProfileNickname("user-a")).toBe("만료테스트");

    // 7일 직전까지는 유효
    vi.setSystemTime(baseTime + CACHE_TTL_MS);
    expect(readCachedProfileNickname("user-a")).toBe("만료테스트");

    // 7일 초과 시 만료 및 삭제
    vi.setSystemTime(baseTime + CACHE_TTL_MS + 1);
    expect(readCachedProfileNickname("user-a")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();
  });

  it("다른 계정으로 전환 시 이전 계정의 캐시를 즉시 제거한다", () => {
    writeCachedProfileNickname("user-a", "유저A");
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeTruthy();

    // pruneOtherProfileNicknameCache 직접 호출 시 타 계정 제거
    pruneOtherProfileNicknameCache("user-b");
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();

    // user-a 다시 저장 후 user-b로 read/write 시 자동 삭제
    writeCachedProfileNickname("user-a", "유저A");
    expect(readCachedProfileNickname("user-b")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();

    writeCachedProfileNickname("user-b", "유저B");
    expect(readCachedProfileNickname("user-b")).toBe("유저B");
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();
  });

  it("로그아웃(clearProfileNicknameCache) 시 모든 유저 캐시를 즉시 삭제한다", () => {
    writeCachedProfileNickname("user-a", "유저A");
    clearProfileNicknameCache();

    expect(readCachedProfileNickname("user-a")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();
  });

  it("손상된 JSON이나 잘못된 페이로드는 예외 없이 무시하고 삭제한다", () => {
    window.localStorage.setItem(
      "booklog:profileNickname:v1:user-a",
      "{broken-json",
    );

    expect(readCachedProfileNickname("user-a")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();

    // nickname 타입이 유효하지 않은 경우
    window.localStorage.setItem(
      "booklog:profileNickname:v1:user-a",
      JSON.stringify({ savedAt: Date.now(), nickname: 12345 }),
    );
    expect(readCachedProfileNickname("user-a")).toBeUndefined();
    expect(
      window.localStorage.getItem("booklog:profileNickname:v1:user-a"),
    ).toBeNull();
  });
});
