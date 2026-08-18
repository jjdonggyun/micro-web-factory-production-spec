import { parseServerEnv } from "@factory/config";
import { createSupabaseAdminClient } from "@factory/db";

export function createControlAdminClient() {
  const env = parseServerEnv(process.env);
  return createSupabaseAdminClient({
    supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
  });
}
