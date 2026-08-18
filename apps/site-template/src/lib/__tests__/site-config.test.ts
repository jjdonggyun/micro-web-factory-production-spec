import { describe, expect, it } from "vitest";
import { siteRuntimeConfigSchema } from "@factory/site-core";

describe("site runtime config", () => {
  it("validates public-only site runtime inputs", () => {
    const result = siteRuntimeConfigSchema.safeParse({
      siteKey: "site_pk_12345678901234567890",
      controlApiUrl: "https://console.example.com",
      siteUrl: "https://color.example.com",
    });

    expect(result.success).toBe(true);
  });
});
