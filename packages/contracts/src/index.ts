import { z } from "zod";

export const workspaceRoleSchema = z.enum(["OWNER", "ADMIN", "EDITOR", "VIEWER"]);
export type WorkspaceRole = z.infer<typeof workspaceRoleSchema>;

export const siteStatusSchema = z.enum(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]);
export type SiteStatus = z.infer<typeof siteStatusSchema>;

export const appEnvironmentSchema = z.enum(["local", "test", "staging", "production"]);
export type AppEnvironment = z.infer<typeof appEnvironmentSchema>;

export const uuidSchema = z.uuid();
export const httpUrlSchema = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "http:" || protocol === "https:";
}, "Only http and https URLs are allowed.");

export const workspaceSchema = z.object({
  id: uuidSchema,
  name: z.string().min(1).max(120),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  ownerUserId: uuidSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Workspace = z.infer<typeof workspaceSchema>;

export const siteConfigSchema = z.object({
  id: uuidSchema,
  workspaceId: uuidSchema,
  name: z.string().min(1).max(120),
  slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  domain: z.string().nullable(),
  locale: z.string().min(2).max(20).default("ko-KR"),
  timezone: z.string().min(1).default("Asia/Seoul"),
  status: siteStatusSchema,
  sitePublicKey: z.string().min(16),
  allowedOrigins: z.array(httpUrlSchema),
  analyticsEnabled: z.boolean(),
  marketingEnabled: z.boolean(),
});
export type SiteConfig = z.infer<typeof siteConfigSchema>;

export const analyticsConsentSchema = z.enum(["unknown", "essential-only", "analytics"]);
export type AnalyticsConsent = z.infer<typeof analyticsConsentSchema>;

export const analyticsEventNameSchema = z.union([
  z.enum([
    "page_view",
    "session_start",
    "tool_start",
    "tool_complete",
    "result_view",
    "share_click",
    "outbound_click",
    "ad_impression",
    "affiliate_click",
    "purchase",
    "error",
    "redirect_click",
  ]),
  z.string().regex(/^custom\.[a-z0-9][a-z0-9_.-]{0,79}$/),
]);
export type AnalyticsEventName = z.infer<typeof analyticsEventNameSchema>;

export const analyticsEventPropertiesSchema = z
  .record(
    z.string().min(1).max(80),
    z.union([z.string().max(2048), z.number().finite(), z.boolean(), z.null()]),
  )
  .default({})
  .superRefine((properties, context) => {
    if (Object.keys(properties).length > 50) {
      context.addIssue({ code: "custom", message: "Analytics properties exceed 50 keys." });
    }
    if (new TextEncoder().encode(JSON.stringify(properties)).byteLength > 8192) {
      context.addIssue({ code: "custom", message: "Analytics properties exceed 8192 bytes." });
    }
  })
  .refine(
    (properties) =>
      Object.keys(properties).every(
        (key) =>
          !/(?:^|[_-])(email|full[_-]?name|phone|address|birth|ssn|password|token|secret|authorization|cookie|api[_-]?key)(?:$|[_-])/i.test(
            key,
          ),
      ),
    "Analytics properties must not include PII or secrets.",
  );

export const analyticsEventSchema = z.object({
  schemaVersion: z.literal(1),
  eventId: z.uuid(),
  eventName: analyticsEventNameSchema,
  occurredAt: z.iso.datetime(),
  pageUrl: httpUrlSchema.optional(),
  referrer: httpUrlSchema.optional(),
  sessionId: z.string().min(8).max(120).optional(),
  anonymousId: z.string().min(8).max(120).optional(),
  utmSource: z.string().max(120).optional(),
  utmMedium: z.string().max(120).optional(),
  utmCampaign: z.string().max(120).optional(),
  utmContent: z.string().max(120).optional(),
  redirectSlug: z.string().min(1).max(120).optional(),
  deviceType: z.enum(["desktop", "mobile", "tablet", "unknown"]).default("unknown"),
  countryCode: z.string().length(2).regex(/^[A-Z]{2}$/).optional(),
  properties: analyticsEventPropertiesSchema,
  consent: analyticsConsentSchema.default("unknown"),
});
export type AnalyticsEvent = z.infer<typeof analyticsEventSchema>;

export const analyticsBatchSchema = z.object({
  siteKey: z.string().min(16),
  events: z.array(analyticsEventSchema).min(1).max(20),
});
export type AnalyticsBatch = z.infer<typeof analyticsBatchSchema>;

export const analyticsKpiSchema = z.object({
  visitors: z.number().int().nonnegative(),
  sessions: z.number().int().nonnegative(),
  pageviews: z.number().int().nonnegative(),
  completions: z.number().int().nonnegative(),
  shares: z.number().int().nonnegative(),
  outboundClicks: z.number().int().nonnegative(),
  revenue: z.number().nonnegative(),
});
export type AnalyticsKpi = z.infer<typeof analyticsKpiSchema>;

export const logContextSchema = z.object({
  requestId: z.string().optional(),
  userId: z.string().optional(),
  workspaceId: z.string().optional(),
  siteId: z.string().optional(),
  jobId: z.string().optional(),
  provider: z.string().optional(),
  operation: z.string().optional(),
});
export type LogContext = z.infer<typeof logContextSchema>;

export const healthStatusSchema = z.object({
  ok: z.boolean(),
  service: z.string(),
  appEnv: appEnvironmentSchema,
  checkedAt: z.iso.datetime(),
  checks: z.record(z.string(), z.object({ ok: z.boolean(), message: z.string().optional() })),
});
export type HealthStatus = z.infer<typeof healthStatusSchema>;
