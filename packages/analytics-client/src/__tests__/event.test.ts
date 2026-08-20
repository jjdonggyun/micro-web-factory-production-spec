import { describe, expect, it } from "vitest";
import { createAnalyticsClient, validateAnalyticsEvent } from "../index";

describe("validateAnalyticsEvent", () => {
  it("requires schema version", () => {
    expect(() =>
      validateAnalyticsEvent({
        eventName: "page_view",
        occurredAt: new Date().toISOString(),
      }),
    ).toThrow();
  });

  it("rejects PII-like analytics properties", () => {
    expect(() =>
      validateAnalyticsEvent({
        schemaVersion: 1,
        eventId: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c691",
        eventName: "page_view",
        occurredAt: new Date().toISOString(),
        properties: { email: "person@example.com" },
      }),
    ).toThrow();
  });

  it("batches events and posts them to the configured endpoint", async () => {
    const calls: { body: unknown; headers: Headers }[] = [];
    const client = createAnalyticsClient({
      siteKey: "site_pk_12345678901234567890",
      endpoint: "https://control.example.com/api/v1/events",
      flushSize: 1,
      fetcher: (_input, init) => {
        if (typeof init?.body !== "string") {
          throw new Error("Expected JSON string body.");
        }
        calls.push({ body: JSON.parse(init.body), headers: new Headers(init.headers) });
        return Promise.resolve(new Response(null, { status: 202 }));
      },
      sessionId: "session-12345678",
      anonymousId: "anonymous-12345678",
    });

    client.track({ eventName: "page_view", pageUrl: "https://site.example.com/" });
    await client.flush();

    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("x-site-key")).toBe("site_pk_12345678901234567890");
  });
});
