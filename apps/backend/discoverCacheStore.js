import { getSupabaseAdmin } from "./supabaseAdmin.js";

const TABLE_NAME = "discover_cache";
let dbCacheDisabled = false;

function isMissingTableError(error) {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return (
    typeof error.message === "string" &&
    /(does not exist|could not find the table)/i.test(error.message)
  );
}

/**
 * Supabase discover_cache 테이블에서 일일 캐시 엔트리를 조회합니다.
 * 테이블 미생성 또는 환경변수 미설정 시 null을 반환하며 무중단 폴백합니다.
 * @param {string} cacheKey
 * @returns {Promise<{ dataDate: string, items: unknown[] } | null>}
 */
export async function readDiscoverDbCache(cacheKey) {
  if (dbCacheDisabled) return null;
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .from(TABLE_NAME)
      .select("data_date, items")
      .eq("cache_key", cacheKey)
      .maybeSingle();

    if (error) {
      if (isMissingTableError(error)) {
        dbCacheDisabled = true;
        console.warn(
          "[discoverCacheStore] discover_cache table not found; falling back to memory cache only.",
        );
      }
      return null;
    }

    if (!data || !Array.isArray(data.items) || data.items.length === 0) {
      return null;
    }

    return {
      dataDate: String(data.data_date ?? ""),
      items: data.items,
    };
  } catch {
    return null;
  }
}

/**
 * Supabase discover_cache 테이블에 일일 캐시 엔트리를 upsert합니다.
 * @param {string} cacheKey
 * @param {string} dataDate
 * @param {unknown[]} items
 */
export async function writeDiscoverDbCache(cacheKey, dataDate, items) {
  if (dbCacheDisabled || !Array.isArray(items) || items.length === 0) return;
  try {
    const supabaseAdmin = getSupabaseAdmin();
    const { error } = await supabaseAdmin.from(TABLE_NAME).upsert(
      {
        cache_key: cacheKey,
        data_date: dataDate,
        items,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "cache_key" },
    );

    if (error && isMissingTableError(error)) {
      dbCacheDisabled = true;
    }
  } catch {
    // DB 캐시 저장 실패는 응답 흐름에 영향을 주지 않음
  }
}
