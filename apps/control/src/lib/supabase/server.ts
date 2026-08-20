import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@factory/db";

export async function createControlServerClient() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error("Supabase public environment variables are required.");
  }

  return createSupabaseServerClient({
    supabaseUrl,
    supabasePublishableKey,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Middleware owns token refresh when this client runs in a Server Component.
        }
      },
    },
  });
}
