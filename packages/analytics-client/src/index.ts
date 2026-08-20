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
  const sessionId = options.sessionId ?? getOrCreateBrowserId("sessionStorage", "mwf.analytics.session");
  const anonymousId =
    options.anonymousId ?? getOrCreateBrowserId("localStorage", "mwf.analytics.anonymous");
  let queue: AnalyticsEvent[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function flush() {
    if (queue.length === 0) {
      return;
    }

    const events = takeQueue();
    const payload = analyticsBatchSchema.parse({ siteKey: options.siteKey, events });

    try {
      const response = await fetcher(options.endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-site-key": options.siteKey,
        },
        body: JSON.stringify(payload),
        keepalive: payload.events.length <= 3,
      });

      if (!response.ok) {
        throw new Error(`Analytics ingestion failed with ${response.status}`);
      }
    } catch (error) {
      restoreQueue(events);
      throw error;
    }
  }

  function flushWithBeacon(): boolean {
    if (queue.length === 0) {
      return true;
    }
    if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") {
      return false;
    }

    const payload = analyticsBatchSchema.parse({ siteKey: options.siteKey, events: queue });
    const accepted = navigator.sendBeacon(
      options.endpoint,
      new Blob([JSON.stringify(payload)], { type: "text/plain;charset=UTF-8" }),
    );
    if (accepted) {
      takeQueue();
    }
    return accepted;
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

  function dispose() {
    if (!flushWithBeacon()) {
      void flush().catch(() => undefined);
    }
    clearTimer();
  }

  function takeQueue(): AnalyticsEvent[] {
    const events = queue;
    queue = [];
    clearTimer();
    return events;
  }

  function restoreQueue(events: AnalyticsEvent[]) {
    queue = [...events, ...queue].slice(0, 50);
    scheduleFlush();
  }

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  return { track, flush, flushWithBeacon, dispose };
}

function getOrCreateBrowserId(
  storageName: "localStorage" | "sessionStorage",
  key: string,
): string {
  if (typeof window === "undefined") {
    return createId();
  }

  try {
    const storage = window[storageName];
    const existing = storage.getItem(key);
    if (existing && existing.length >= 8 && existing.length <= 120) {
      return existing;
    }
    const id = createId();
    storage.setItem(key, id);
    return id;
  } catch {
    return createId();
  }
}

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  throw new Error("crypto.randomUUID is required for analytics event identifiers.");
}
