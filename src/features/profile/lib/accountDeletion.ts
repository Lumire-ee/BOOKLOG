export type OAuthProvider = "google" | "kakao";

export const ACCOUNT_DELETE_PENDING_STORAGE_KEY = "ACCOUNT_DELETE_PENDING";
export const ACCOUNT_DELETE_REAUTH_WINDOW_MS = 5 * 60 * 1000;

type AccountDeletePendingPayload = {
  provider: OAuthProvider;
  requestedAt: number;
};

function canUseSessionStorage() {
  return (
    typeof window !== "undefined" &&
    typeof window.sessionStorage !== "undefined"
  );
}

export function setAccountDeletePending(provider: OAuthProvider) {
  if (!canUseSessionStorage()) return;

  const payload: AccountDeletePendingPayload = {
    provider,
    requestedAt: Date.now(),
  };
  window.sessionStorage.setItem(
    ACCOUNT_DELETE_PENDING_STORAGE_KEY,
    JSON.stringify(payload),
  );
}

export function clearAccountDeletePending() {
  if (!canUseSessionStorage()) return;
  window.sessionStorage.removeItem(ACCOUNT_DELETE_PENDING_STORAGE_KEY);
}

function parseAccountDeletePending(
  raw: string,
): AccountDeletePendingPayload | null {
  try {
    const parsed = JSON.parse(raw) as Partial<AccountDeletePendingPayload>;
    const provider = parsed.provider;
    const requestedAt = parsed.requestedAt;

    if (
      (provider !== "google" && provider !== "kakao") ||
      typeof requestedAt !== "number" ||
      !Number.isFinite(requestedAt)
    ) {
      return null;
    }

    return { provider, requestedAt };
  } catch {
    return null;
  }
}

export function getAccountDeletePending(): AccountDeletePendingPayload | null {
  if (!canUseSessionStorage()) return null;

  const raw = window.sessionStorage.getItem(ACCOUNT_DELETE_PENDING_STORAGE_KEY);
  if (!raw) return null;

  return parseAccountDeletePending(raw);
}

export function pruneExpiredAccountDeletePending(
  provider?: OAuthProvider | null,
  now = Date.now(),
): boolean {
  if (!canUseSessionStorage()) return false;

  const raw = window.sessionStorage.getItem(ACCOUNT_DELETE_PENDING_STORAGE_KEY);
  if (!raw) return false;

  const pending = parseAccountDeletePending(raw);
  if (
    !pending ||
    now - pending.requestedAt > ACCOUNT_DELETE_REAUTH_WINDOW_MS ||
    (provider && pending.provider !== provider)
  ) {
    clearAccountDeletePending();
    return true;
  }

  return false;
}

export function hasFreshAccountDeletePending(now = Date.now()) {
  const pending = getAccountDeletePending();
  if (!pending) return false;

  return now - pending.requestedAt <= ACCOUNT_DELETE_REAUTH_WINDOW_MS;
}

export function getFreshAccountDeletePending(
  provider?: OAuthProvider | null,
  now = Date.now(),
) {
  const pending = getAccountDeletePending();
  if (!pending) return null;

  if (now - pending.requestedAt > ACCOUNT_DELETE_REAUTH_WINDOW_MS) {
    return null;
  }

  if (provider && pending.provider !== provider) {
    return null;
  }

  return pending;
}

export function isRecentSignIn(
  lastSignInAt: string | null | undefined,
  now = Date.now(),
) {
  if (!lastSignInAt) return false;

  const signInTime = new Date(lastSignInAt).getTime();
  if (!Number.isFinite(signInTime)) return false;

  return now - signInTime <= ACCOUNT_DELETE_REAUTH_WINDOW_MS;
}
