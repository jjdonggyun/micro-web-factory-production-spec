import { describe, expect, it } from "vitest";
import { buildCanonicalUrl, buildRedirectUrl, buildUtmUrl } from "../index";

describe("buildCanonicalUrl", () => {
  it("builds absolute URLs from site config", () => {
    expect(
      buildCanonicalUrl(
        {
          siteKey: "site_pk_12345678901234567890",
          controlApiUrl: "https://console.example.com",
          siteUrl: "https://color.example.com",
        },
        "/today",
      ),
    ).toBe("https://color.example.com/today");
  });

  it("builds UTM URLs without dropping existing query params", () => {
    expect(
      buildUtmUrl("https://example.com/path?a=1", {
        source: "x",
        medium: "social",
        campaign: "daily",
      }),
    ).toBe("https://example.com/path?a=1&utm_source=x&utm_medium=social&utm_campaign=daily");
  });

  it("rejects unsafe redirect slugs", () => {
    expect(() => buildRedirectUrl("https://control.example.com", "../x")).toThrow();
  });

  it("rejects executable and credential-bearing redirect targets", () => {
    expect(() => buildUtmUrl("javascript:alert(1)", {})).toThrow();
    expect(() => buildUtmUrl("https://user:password@example.com", {})).toThrow();
  });
});
