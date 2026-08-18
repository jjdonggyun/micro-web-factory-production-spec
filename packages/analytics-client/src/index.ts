import {
  analyticsBatchSchema,
  analyticsEventSchema,
  type AnalyticsConsent,
  type AnalyticsEvent,
  type AnalyticsEventName,
} from "@factory/contracts";

export type TrackEventInput = {
  eventName: AnalyticsEventName;
  pageUrl?: string;
  referrer?: string;
  properties?: AnalyticsEvent["properties"];
  redirectSlug?: string;
  consent?: AnalyticsConsent;
};

export type AnalyticsClientOptions = {
  siteKey: string;
  endpoint: string;
  flushSize?: number;
  flushIntervalMs?: number;
  fetcher?: typeof fetch;
  sessionId?: string;
  anonymousId?: string;
};

export function validateAnalyticsEvent(input: unknown): AnalyticsEvent {
  return analyticsEventSchema.parse(input);
}

export function validateAnalyticsBatch(input: unknown) {
  return analyticsBatchSchema.parse(input);
}

export function createAnalyticsClient(options: AnalyticsClientOptions) {
  const fetcher = options.fetcher ?? fetch;
  const flushSize = options.flushSize ?? 10;
  const flushIntervalMs = options.flushIntervalMs ?? 5000;
  const sessionId = options.sessionId ?? createId();
  const anonymousId = options.anonymousId ?? createId();
  let queue: AnalyticsEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function flush() {
    if (queue.length === 0) {
      return;
    }

    const events = queue;
    queue = [];
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }

    const payload = analyticsBatchSchema.parse({
      siteKey: options.siteKey,
      events,
    });

    const response = await fetcher(options.endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: payload.events.length <= 3,
    });

    if (!response.ok) {
      queue = [...events, ...queue].slice(0, 50);
      throw new Error(`Analytics ingestion failed with ${response.status}`);
    }
  }

  function scheduleFlush() {
    if (!timer) {
      timer = setTimeout(() => {
        void flush().catch(() => undefined);
      }, flushIntervalMs);
    }
  }

  function track(input: TrackEventInput) {
    const event = analyticsEventSchema.parse({
      schemaVersion: 1,
      eventId: createId(),
      eventName: input.eventName,
      occurredAt: new Date().toISOString(),
      pageUrl: input.pageUrl,
      referrer: input.referrer,
      sessionId,
      anonymousId,
      redirectSlug: input.redirectSlug,
      deviceType: "unknown",
      properties: input.properties ?? {},
      consent: input.consent ?? "unknown",
    });

    queue.push(event);
    if (queue.length >= flushSize) {
      void flush().catch(() => undefined);
      return;
    }
    scheduleFlush();
  }

  return { track, flush };
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  throw new Error("crypto.randomUUID is required for analytics event identifiers.");
}
