const DEFAULT_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, code: string | undefined, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type ErrorBody = {
  code?: unknown;
  error?: unknown;
  message?: unknown;
};

async function parseErrorBody(res: Response): Promise<{
  code?: string;
  message?: string;
}> {
  try {
    const text = await res.text();
    if (!text.trim()) return {};

    const parsed = JSON.parse(text) as ErrorBody;
    if (!parsed || typeof parsed !== "object") return {};

    const code = typeof parsed.code === "string" ? parsed.code : undefined;
    const message =
      typeof parsed.message === "string"
        ? parsed.message
        : typeof parsed.error === "string"
          ? parsed.error
          : undefined;

    return { code, message };
  } catch {
    return {};
  }
}

export async function fetchJson<T>(
  url: RequestInfo | URL,
  init?: RequestInit,
  label?: string,
): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(DEFAULT_TIMEOUT_MS);
  const signal = init?.signal
    ? AbortSignal.any([init.signal, timeoutSignal])
    : timeoutSignal;

  const res = await fetch(url, { ...init, signal });

  if (!res.ok) {
    const { code, message } = await parseErrorBody(res);
    throw new ApiError(
      res.status,
      code,
      message ?? `${label ?? "Request"} failed: ${res.status}`,
    );
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text.trim()) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}
