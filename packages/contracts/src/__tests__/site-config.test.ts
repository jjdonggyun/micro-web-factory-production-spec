import { describe, expect, it } from "vitest";
import { siteConfigSchema } from "../index";

describe("siteConfigSchema", () => {
  it("rejects invalid origins", () => {
    const result = siteConfigSchema.safeParse({
      id: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c691",
      workspaceId: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c692",
      name: "Today's Color",
      slug: "todays-color",
      domain: null,
      status: "DRAFT",
      sitePublicKey: "site_pk_12345678901234567890",
      allowedOrigins: ["javascript:alert(1)"],
      analyticsEnabled: true,
      marketingEnabled: false,
    });

    expect(result.success).toBe(false);
  });
});
