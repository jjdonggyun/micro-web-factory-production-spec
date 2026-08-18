import { analyticsBatchSchema, type AnalyticsBatch, type AnalyticsEvent } from "@factory/contracts";
import { AppError, type Logger } from "@factory/observability";

export type IngestionSite = {
  id: string;
  workspaceId: string;
  status: "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
  allowedOrigins: string[];
  analyticsEnabled: boolean;
};

export type AnalyticsEventInsert = {
  workspaceId: string;
  siteId: string;
  eventId: string;
  sessionId: string | null;
  anonymousId: string | null;
  eventName: string;
  occurredAt: string;
  receivedAt: string;
  pageUrl: string | null;
  referrer: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  redirectSlug: string | null;
  deviceType: string | null;
  countryCode: string | null;
  properties: Record<string, string | number | boolean | null>;
};

export interface AnalyticsRepository {
  findSiteByPublicKey(siteKey: string): Promise<IngestionSite | null>;
  insertEvents(events: AnalyticsEventInsert[]): Promise<void>;
}

export interface RateLimiter {
  consume(input: { key: string; limit: number; windowSeconds: number }): Promise<boolean>;
}

export type IngestAnalyticsInput = {
  body: unknown;
  origin: string | null;
  requestId: string;
};

export async function ingestAnalyticsBatch(input: {
  request: IngestAnalyticsInput;
  repository: AnalyticsRepository;
  rateLimiter: RateLimiter;
  logger: Logger;
}) {
  const batch = analyticsBatchSchema.parse(input.request.body);
  assertBatchEventIdsAreUnique(batch);

  const site = await input.repository.findSiteByPublicKey(batch.siteKey);
  if (!site) {
    throw new AppError({
      kind: "AUTHORIZATION",
      message: "Unknown site public key.",
      publicMessage: "Analytics source is not allowed.",
    });
  }

  if (site.status !== "ACTIVE" || !site.analyticsEnabled) {
    throw new AppError({
      kind: "AUTHORIZATION",
      message: `Analytics disabled for site ${site.id}.`,
      publicMessage: "Analytics source is not active.",
    });
  }

  assertOriginAllowed(input.request.origin, site.allowedOrigins);

  const allowedByRateLimit = await input.rateLimiter.consume({
    key: `analytics:${site.id}`,
    limit: 300,
    windowSeconds: 60,
  });

  if (!allowedByRateLimit) {
    throw new AppError({
      kind: "RETRYABLE",
      message: "Analytics rate limit exceeded.",
      publicMessage: "Too many analytics events.",
      retryable: true,
    });
  }

  const receivedAt = new Date().toISOString();
  await input.repository.insertEvents(
    batch.events.map((event) => mapEvent(site, event, receivedAt)),
  );

  input.logger.info("analytics.ingest.accepted", {
    siteId: site.id,
    workspaceId: site.workspaceId,
    eventCount: batch.events.length,
  });

  return { accepted: batch.events.length };
}

function assertBatchEventIdsAreUnique(batch: AnalyticsBatch) {
  const uniqueIds = new Set(batch.events.map((event) => event.eventId));
  if (uniqueIds.size !== batch.events.length) {
    throw new AppError({
      kind: "VALIDATION",
      message: "Duplicate event IDs in batch.",
      publicMessage: "Invalid analytics payload.",
    });
  }
}

function assertOriginAllowed(origin: string | null, allowedOrigins: string[]) {
  if (!origin) {
    throw new AppError({
      kind: "AUTHORIZATION",
      message: "Missing Origin header.",
      publicMessage: "Analytics source is not allowed.",
    });
  }

  const normalizedOrigin = normalizeOrigin(origin);
  const allowed = allowedOrigins.map((value) => normalizeOrigin(value));
  if (!allowed.includes(normalizedOrigin)) {
    throw new AppError({
      kind: "AUTHORIZATION",
      message: "Origin is not allowed for site.",
      publicMessage: "Analytics source is not allowed.",
    });
  }
}

function normalizeOrigin(value: string): string {
  return new URL(value).origin;
}

function mapEvent(site: IngestionSite, event: AnalyticsEvent, receivedAt: string): AnalyticsEventInsert {
  return {
    workspaceId: site.workspaceId,
    siteId: site.id,
    eventId: event.eventId,
    sessionId: event.sessionId ?? null,
    anonymousId: event.anonymousId ?? null,
    eventName: event.eventName,
    occurredAt: event.occurredAt,
    receivedAt,
    pageUrl: event.pageUrl ?? null,
    referrer: event.referrer ?? null,
    utmSource: event.utmSource ?? null,
    utmMedium: event.utmMedium ?? null,
    utmCampaign: event.utmCampaign ?? null,
    utmContent: event.utmContent ?? null,
    redirectSlug: event.redirectSlug ?? null,
    deviceType: event.deviceType,
    countryCode: event.countryCode ?? null,
    properties: event.properties,
  };
}
