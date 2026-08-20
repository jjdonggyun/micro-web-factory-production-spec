import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AnalyticsEventInsert,
  AnalyticsRepository,
  IngestionSite,
  RateLimiter,
} from "@factory/analytics-server";
import type { Database, Json } from "@factory/db";

export class SupabaseAnalyticsRepository implements AnalyticsRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async findSiteByPublicKey(siteKey: string): Promise<IngestionSite | null> {
    const { data, error } = await this.supabase
      .from("sites")
      .select("id, workspace_id, status, allowed_origins, analytics_enabled")
      .eq("site_public_key", siteKey)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return null;
    }

    return {
      id: data.id,
      workspaceId: data.workspace_id,
      status: data.status,
      allowedOrigins: data.allowed_origins,
      analyticsEnabled: data.analytics_enabled,
    };
  }

  async insertEvents(events: AnalyticsEventInsert[]): Promise<number> {
    if (events.length === 0) {
      return 0;
    }

    const { data, error } = await this.supabase
      .from("analytics_events")
      .upsert(
        events.map((event) => ({
          workspace_id: event.workspaceId,
          site_id: event.siteId,
          event_id: event.eventId,
          session_id: event.sessionId,
          anonymous_id: event.anonymousId,
          event_name: event.eventName,
          occurred_at: event.occurredAt,
          received_at: event.receivedAt,
          page_url: event.pageUrl,
          referrer: event.referrer,
          utm_source: event.utmSource,
          utm_medium: event.utmMedium,
          utm_campaign: event.utmCampaign,
          utm_content: event.utmContent,
          redirect_slug: event.redirectSlug,
          device_type: event.deviceType,
          country_code: event.countryCode,
          properties: event.properties as Json,
        })),
        { onConflict: "site_id,event_id", ignoreDuplicates: true },
      )
      .select("id");

    if (error) {
      throw error;
    }
    return data.length;
  }
}

export class SupabaseRateLimiter implements RateLimiter {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async consume(input: { key: string; limit: number; windowSeconds: number }): Promise<boolean> {
    const windowMs = input.windowSeconds * 1000;
    const windowStartedAt = new Date(Math.floor(Date.now() / windowMs) * windowMs).toISOString();
    const { data, error } = await this.supabase.rpc("consume_rate_limit", {
      bucket_key: input.key,
      window_started_at: windowStartedAt,
      max_count: input.limit,
    });

    if (error) {
      throw error;
    }

    return data;
  }
}
