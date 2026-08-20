import { describe, expect, it } from "vitest";
import { createLogger } from "@factory/observability";
import {
  ingestAnalyticsBatch,
  type AnalyticsRepository,
  type RateLimiter,
  type IngestionSite,
} from "../index";

const site: IngestionSite = {
  id: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c691",
  workspaceId: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c692",
  status: "ACTIVE",
  allowedOrigins: ["https://site.example.com"],
  analyticsEnabled: true,
};

function repository(): AnalyticsRepository {
  return {
    findSiteByPublicKey: () => Promise.resolve(site),
    insertEvents: () => Promise.resolve(1),
  };
}

const rateLimiter: RateLimiter = {
  consume: () => Promise.resolve(true),
};

describe("ingestAnalyticsBatch", () => {
  it("rejects requests from an unregistered origin", async () => {
    await expect(
      ingestAnalyticsBatch({
        request: {
          body: {
            siteKey: "site_pk_12345678901234567890",
            events: [
              {
                schemaVersion: 1,
                eventId: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c693",
                eventName: "page_view",
                occurredAt: new Date().toISOString(),
                properties: {},
              },
            ],
          },
          origin: "https://evil.example.com",
          requestId: "req_1",
        },
        repository: repository(),
        rateLimiter,
        logger: createLogger(),
      }),
    ).rejects.toThrow();
  });

  it("accepts a valid analytics batch", async () => {
    await expect(
      ingestAnalyticsBatch({
        request: {
          body: {
            siteKey: "site_pk_12345678901234567890",
            events: [
              {
                schemaVersion: 1,
                eventId: "018f4b9c-6f39-7a7c-8b5e-6bb508f3c694",
                eventName: "page_view",
                occurredAt: new Date().toISOString(),
                pageUrl: "https://site.example.com/",
                properties: {},
              },
            ],
          },
          origin: "https://site.example.com",
          requestId: "req_2",
        },
        repository: repository(),
        rateLimiter,
        logger: createLogger(),
      }),
    ).resolves.toEqual({ accepted: 1, rejected: 0 });
  });
});
