import { createBrowserClient, createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { CookieOptions } from "@supabase/ssr";
import type { Database } from "./database.types";
export type { Database, Json } from "./database.types";

export type SupabaseCookieAdapter = {
  getAll(): { name: string; value: string }[];
  setAll(cookies: { name: string; value: string; options: CookieOptions }[]): void;
};

export function createSupabaseBrowserClient(input: {
  supabaseUrl: string;
  supabasePublishableKey: string;
}) {
  return createBrowserClient<Database>(input.supabaseUrl, input.supabasePublishableKey);
}

export function createSupabaseServerClient(input: {
  supabaseUrl: string;
  supabasePublishableKey: string;
  cookies: SupabaseCookieAdapter;
}) {
  return createServerClient<Database>(input.supabaseUrl, input.supabasePublishableKey, {
    cookies: input.cookies,
  });
}

export function createSupabaseAdminClient(input: {
  supabaseUrl: string;
  serviceRoleKey: string;
}) {
  return createClient<Database>(input.supabaseUrl, input.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function mapWorkspaceRole(row: {
  role: Database["public"]["Enums"]["workspace_role"];
}) {
  return row.role;
}
