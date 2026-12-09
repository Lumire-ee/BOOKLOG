import { supabase } from "./supabase";

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "") ||
  "https://booklog-backend-jasy.onrender.com";

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const accessToken = data.session?.access_token;
  if (!accessToken) {
    throw new Error("로그인이 필요합니다.");
  }

  return {
    Authorization: `Bearer ${accessToken}`,
  };
}

export async function fetchApiJson<T>(
  path: string,
  options?: RequestInit,
  requireAuth = false,
): Promise<T> {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const authHeaders = requireAuth ? await getAuthHeaders() : {};

  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...authHeaders,
      ...(options?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `요청에 실패했습니다. (${response.status})`;
    try {
      const payload = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (payload?.error || payload?.message) {
        message = payload.error || payload.message || message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}
