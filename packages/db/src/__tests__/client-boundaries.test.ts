import { describe, expect, it } from "vitest";
import { createSupabaseAdminClient } from "../index";

describe("Supabase client boundaries", () => {
  it("creates admin client only with explicit service role input", () => {
    const client = createSupabaseAdminClient({
      supabaseUrl: "http://127.0.0.1:54321",
      serviceRoleKey: "service-role-key",
    });

    expect(client).toBeDefined();
  });
});
