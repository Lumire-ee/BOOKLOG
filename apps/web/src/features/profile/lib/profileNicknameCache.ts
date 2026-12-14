const CACHE_KEY_PREFIX = "booklog:profileNickname:v1:";
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7일

type CachedPayload = {
  savedAt: number;
  nickname: string | null;
};

function getCacheKey(userId: string) {
  return `${CACHE_KEY_PREFIX}${userId}`;
}

/**
 * 다른 계정의 잔여 캐시를 정리해 계정 전환 시 이전 유저의 닉네임이 남지 않도록 보장합니다.
 */
export function pruneOtherProfileNicknameCache(activeUserId: string): void {
  if (typeof window === "undefined") return;
  const activeKey = getCacheKey(activeUserId);
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(CACHE_KEY_PREFIX) && key !== activeKey) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // 스토리지 접근 불가 환경 무시
  }
}

export function readCachedProfileNickname(
  userId: string,
): string | null | undefined {
  if (typeof window === "undefined" || !userId) return undefined;
  pruneOtherProfileNicknameCache(userId);

  const key = getCacheKey(userId);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;

    const parsed = JSON.parse(raw) as Partial<CachedPayload> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      typeof parsed.savedAt !== "number" ||
      (typeof parsed.nickname !== "string" && parsed.nickname !== null) ||
      Date.now() - parsed.savedAt > CACHE_TTL_MS
    ) {
      window.localStorage.removeItem(key);
      return undefined;
    }

    return parsed.nickname;
  } catch {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    return undefined;
  }
}

export function writeCachedProfileNickname(
  userId: string,
  nickname: string | null,
): void {
  if (typeof window === "undefined" || !userId) return;
  pruneOtherProfileNicknameCache(userId);

  const payload: CachedPayload = {
    savedAt: Date.now(),
    nickname,
  };
  try {
    window.localStorage.setItem(getCacheKey(userId), JSON.stringify(payload));
  } catch {
    // QuotaExceededError 등 저장 실패 시 앱 동작에 영향 없도록 무시
  }
}

/**
 * 로그아웃 또는 세션 만료 시 모든 계정의 프로필 닉네임 캐시를 즉시 삭제합니다.
 */
export function clearProfileNicknameCache(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(CACHE_KEY_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore
  }
}
