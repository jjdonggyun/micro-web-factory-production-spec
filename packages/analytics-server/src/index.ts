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
  insertEvents(events: AnalyticsEventInsert[]): Promise<number>;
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
  const events = deduplicateEvents(batch.events);
  assertEventTimesAreAcceptable(events);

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
      kind: "RATE_LIMIT",
      message: "Analytics rate limit exceeded.",
      publicMessage: "Too many analytics events.",
      code: "RATE_LIMITED",
      retryable: true,
    });
  }

  const receivedAt = new Date().toISOString();
  const accepted = await input.repository.insertEvents(
    events.map((event) => mapEvent(site, event, receivedAt)),
  );

  input.logger.info("analytics.ingest.accepted", {
    siteId: site.id,
    workspaceId: site.workspaceId,
    eventCount: accepted,
  });

  return { accepted, rejected: 0 };
}

function deduplicateEvents(events: AnalyticsBatch["events"]): AnalyticsEvent[] {
  const unique = new Map<string, AnalyticsEvent>();
  for (const event of events) {
    if (!unique.has(event.eventId)) {
      unique.set(event.eventId, event);
    }
  }
  return [...unique.values()];
}

function assertEventTimesAreAcceptable(events: AnalyticsEvent[]) {
  const now = Date.now();
  const oldestAllowed = now - 7 * 24 * 60 * 60 * 1000;
  const newestAllowed = now + 5 * 60 * 1000;
  if (
    events.some((event) => {
      const occurredAt = new Date(event.occurredAt).getTime();
      return occurredAt < oldestAllowed || occurredAt > newestAllowed;
    })
  ) {
    throw new AppError({
      kind: "VALIDATION",
      message: "Analytics event timestamp is outside the accepted window.",
      publicMessage: "Invalid analytics payload.",
      code: "INVALID_EVENT_TIMESTAMP",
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
