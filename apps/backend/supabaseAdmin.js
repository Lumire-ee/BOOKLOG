import { createClient } from "@supabase/supabase-js";

let adminClient = null;
let adminClientKey = "";

export function getSupabaseAdmin() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 설정이 필요합니다.",
    );
  }

  const nextKey = `${supabaseUrl}::${serviceKey}`;
  if (adminClient && adminClientKey === nextKey) {
    return adminClient;
  }

  adminClientKey = nextKey;
  adminClient = createClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return adminClient;
}
