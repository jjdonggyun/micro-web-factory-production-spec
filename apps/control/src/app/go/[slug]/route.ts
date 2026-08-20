import { after, NextResponse } from "next/server";
import { buildUtmUrl } from "@factory/site-core";
import { createLogger } from "@factory/observability";
import { SupabaseRateLimiter } from "@/lib/analytics/repository";
import { createControlAdminClient } from "@/lib/supabase/admin";

type Context = {
  params: Promise<{ slug: string }>;
};

export async function GET(request: Request, context: Context) {
  const requestId = crypto.randomUUID();
  const logger = createLogger({ requestId, operation: "redirect.resolve" });
  const { slug } = await context.params;
  if (!/^[a-zA-Z0-9-]{1,120}$/.test(slug)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const supabase = createControlAdminClient();
  const { data, error } = await supabase
    .from("redirect_links")
    .select("workspace_id, site_id, target_url, utm_source, utm_medium, utm_campaign, utm_content, expires_at")
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error || !data || isExpired(data.expires_at)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let targetUrl: string;
  try {
    targetUrl = buildUtmUrl(data.target_url, {
      source: data.utm_source ?? undefined,
      medium: data.utm_medium ?? undefined,
      campaign: data.utm_campaign ?? undefined,
      content: data.utm_content ?? undefined,
    });
  } catch {
    logger.warn("redirect.target.rejected", { siteId: data.site_id, redirectSlug: slug });
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  after(async () => {
    try {
      const allowed = await new SupabaseRateLimiter(supabase).consume({
        key: `redirect:${data.site_id}:${slug}`,
        limit: 600,
        windowSeconds: 60,
      });
      if (!allowed) {
        logger.warn("redirect.analytics.rate_limited", {
          siteId: data.site_id,
          redirectSlug: slug,
        });
        return;
      }

      const timestamp = new Date().toISOString();
      const { error: analyticsError } = await supabase.from("analytics_events").insert({
        workspace_id: data.workspace_id,
        site_id: data.site_id,
        event_id: crypto.randomUUID(),
        event_name: "redirect_click",
        occurred_at: timestamp,
        received_at: timestamp,
        page_url: request.url,
        redirect_slug: slug,
        device_type: "unknown",
        properties: {},
      });
      if (analyticsError) {
        throw analyticsError;
      }
    } catch (analyticsError) {
      logger.warn("redirect.analytics.failed", {
        siteId: data.site_id,
        redirectSlug: slug,
        errorCode:
          typeof analyticsError === "object" &&
          analyticsError !== null &&
          "code" in analyticsError
            ? String(analyticsError.code)
            : "UNKNOWN",
      });
    }
  });

  return NextResponse.redirect(targetUrl, { status: 302 });
}

function isExpired(expiresAt: string | null) {
  return Boolean(expiresAt && new Date(expiresAt).getTime() <= Date.now());
}
