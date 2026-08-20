import { describe, expect, it } from "vitest";
import { parseLocalBootstrapEnv, parseServerEnv } from "../index";

const validEnv = {
  APP_ENV: "local",
  APP_URL: "http://localhost:3000",
  ROOT_DOMAIN: "localhost",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  CRON_SECRET: "123456789012345678901234",
  SOCIAL_TOKEN_ENCRYPTION_KEY_V1: "abcdefghijklmnopqrstuvwxyz123456",
  SOCIAL_TOKEN_ACTIVE_KEY_VERSION: "1",
};

describe("parseServerEnv", () => {
  it("separates server-only secrets from public env and validates required values", () => {
    expect(parseServerEnv(validEnv).SUPABASE_SERVICE_ROLE_KEY).toBe("service");
  });

  it("fails fast when a server secret is absent", () => {
    const input: Record<string, string> = { ...validEnv };
    delete input.SUPABASE_SERVICE_ROLE_KEY;

    expect(() => parseServerEnv(input)).toThrow();
  });

  it("parses kill switches without treating the string false as enabled", () => {
    expect(
      parseServerEnv({
        ...validEnv,
        MARKETING_GLOBAL_ENABLED: "false",
        PUBLISHING_GLOBAL_ENABLED: "true",
      }),
    ).toMatchObject({
      MARKETING_GLOBAL_ENABLED: false,
      PUBLISHING_GLOBAL_ENABLED: true,
    });

    expect(() =>
      parseServerEnv({ ...validEnv, PUBLISHING_GLOBAL_ENABLED: "1" }),
    ).toThrow();
  });

  it("only accepts explicit local bootstrap credentials", () => {
    expect(
      parseLocalBootstrapEnv({
        APP_ENV: "local",
        LOCAL_BOOTSTRAP_EMAIL: "owner@local.test",
        LOCAL_BOOTSTRAP_PASSWORD: "a-secure-local-password",
      }),
    ).toMatchObject({ APP_ENV: "local" });

    expect(() =>
      parseLocalBootstrapEnv({
        APP_ENV: "production",
        LOCAL_BOOTSTRAP_EMAIL: "owner@example.com",
        LOCAL_BOOTSTRAP_PASSWORD: "a-secure-local-password",
      }),
    ).toThrow();
  });
});
