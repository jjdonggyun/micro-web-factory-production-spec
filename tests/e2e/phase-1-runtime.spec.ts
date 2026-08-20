import { randomBytes, randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { parseLocalBootstrapEnv, parseServerEnv, parseSitePublicEnv } from "@factory/config";
import { createSupabaseAdminClient } from "@factory/db";

const serverEnv = parseServerEnv(process.env);
const siteEnv = parseSitePublicEnv(process.env);
const bootstrapEnv = parseLocalBootstrapEnv(process.env);
const admin = createSupabaseAdminClient({
  supabaseUrl: serverEnv.NEXT_PUBLIC_SUPABASE_URL,
  serviceRoleKey: serverEnv.SUPABASE_SERVICE_ROLE_KEY,
});
const runId = randomBytes(6).toString("hex");

let siteId: string;
let workspaceId: string;

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const { data: site, error } = await admin
    .from("sites")
    .select("id, workspace_id")
    .eq("site_public_key", siteEnv.NEXT_PUBLIC_SITE_KEY)
    .single();
  assertNoError(error);
  siteId = site.id;
  workspaceId = site.workspace_id;
});

test("health endpoints distinguish liveness and readiness", async ({ request }) => {
  const [controlLive, controlReady, siteLive] = await Promise.all([
    request.get("http://localhost:3000/api/health/live"),
    request.get("http://localhost:3000/api/health/ready"),
    request.get("http://localhost:3001/api/health/live"),
  ]);
  expect(controlLive.status()).toBe(200);
  expect(controlReady.status()).toBe(200);
  expect(siteLive.status()).toBe(200);
  const readyBody = (await controlReady.json()) as { checks: { database: { ok: boolean } } };
  expect(readyBody.checks.database.ok).toBe(true);
});

test("Today's Color sends browser analytics through the real Control API", async ({ page }) => {
  const diagnostics = collectBrowserErrors(page);
  const preflight = await page.request.fetch("http://localhost:3000/api/v1/events", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:3001",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,x-site-key",
    },
  });
  expect(preflight.status()).toBe(204);
  expect(preflight.headers()["access-control-allow-origin"]).toBe("http://localhost:3001");
  expect(preflight.headers()["access-control-allow-headers"]).toContain("X-Site-Key");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /.+/ })).toBeVisible();
  await page.getByRole("button", { name: /Try another/i }).click();

  await expect
    .poll(async () => {
      const { count, error } = await admin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("site_id", siteId)
        .in("event_name", ["page_view", "tool_complete"]);
      assertNoError(error);
      return count ?? 0;
    })
    .toBeGreaterThanOrEqual(2);
  expect(diagnostics).toEqual([]);
});

test("Today's Color remains usable on a mobile viewport", async ({ page }) => {
  const diagnostics = collectBrowserErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /.+/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Try another/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Share/i })).toBeVisible();
  expect(diagnostics).toEqual([]);
});

test("analytics API rejects unsafe requests with stable statuses", async ({ request }) => {
  const validBody = analyticsBody(siteEnv.NEXT_PUBLIC_SITE_KEY);

  const unknownSite = await postAnalytics(request, {
    body: analyticsBody("site_pk_unknown_12345678901234567890"),
    siteKey: "site_pk_unknown_12345678901234567890",
    origin: "http://localhost:3001",
  });
  await expectSafeError(unknownSite, 403, "AUTHORIZATION_ERROR");

  const forbiddenOrigin = await postAnalytics(request, {
    body: validBody,
    siteKey: siteEnv.NEXT_PUBLIC_SITE_KEY,
    origin: "https://evil.example.com",
  });
  await expectSafeError(forbiddenOrigin, 403, "AUTHORIZATION_ERROR");

  const malformed = await request.post("http://localhost:3000/api/v1/events", {
    headers: {
      Origin: "http://localhost:3001",
      "Content-Type": "application/json",
      "X-Site-Key": siteEnv.NEXT_PUBLIC_SITE_KEY,
    },
    data: Buffer.from("{not-json", "utf8"),
  });
  await expectSafeError(malformed, 400, "MALFORMED_JSON");

  const oversized = await request.post("http://localhost:3000/api/v1/events", {
    headers: {
      Origin: "http://localhost:3001",
      "Content-Type": "application/json",
      "X-Site-Key": siteEnv.NEXT_PUBLIC_SITE_KEY,
    },
    data: JSON.stringify({ siteKey: siteEnv.NEXT_PUBLIC_SITE_KEY, padding: "x".repeat(70_000) }),
  });
  await expectSafeError(oversized, 413, "PAYLOAD_TOO_LARGE");

  const piiBody = analyticsBody(siteEnv.NEXT_PUBLIC_SITE_KEY);
  piiBody.events[0]!.properties = { access_token: "must-not-be-stored" };
  const pii = await postAnalytics(request, {
    body: piiBody,
    siteKey: siteEnv.NEXT_PUBLIC_SITE_KEY,
    origin: "http://localhost:3001",
  });
  await expectSafeError(pii, 400, "VALIDATION_ERROR");
});

test("analytics API enforces the distributed rate limit", async ({ request }) => {
  const windowStartedAt = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString();
  await consumeRateLimit(`analytics:${siteId}`, windowStartedAt, 300, 301);
  const response = await postAnalytics(request, {
    body: analyticsBody(siteEnv.NEXT_PUBLIC_SITE_KEY),
    siteKey: siteEnv.NEXT_PUBLIC_SITE_KEY,
    origin: "http://localhost:3001",
  });
  await expectSafeError(response, 429, "RATE_LIMITED");
  expect(response.headers()["retry-after"]).toBe("60");
});

test("redirect tracking is controlled, asynchronous, and resilient", async ({ request }) => {
  const validSlug = `valid-${runId}`;
  const inactiveSlug = `inactive-${runId}`;
  const unsafeSlug = `unsafe-${runId}`;
  const { error: insertError } = await admin.from("redirect_links").insert([
    {
      workspace_id: workspaceId,
      site_id: siteId,
      slug: validSlug,
      target_url: "http://localhost:3001/result?existing=1",
      active: true,
      utm_source: "x",
      utm_medium: "social",
      utm_campaign: "runtime",
    },
    {
      workspace_id: workspaceId,
      site_id: siteId,
      slug: inactiveSlug,
      target_url: "https://example.com/inactive",
      active: false,
    },
    {
      workspace_id: workspaceId,
      site_id: siteId,
      slug: unsafeSlug,
      target_url: "https://user:password@example.com/unsafe",
      active: true,
    },
  ]);
  assertNoError(insertError);

  const redirect = await request.get(
    `http://localhost:3000/go/${validSlug}?target=https://evil.example.com`,
    { maxRedirects: 0 },
  );
  expect(redirect.status()).toBe(302);
  const location = redirect.headers().location;
  expect(location).toContain("http://localhost:3001/result?existing=1");
  expect(location).toContain("utm_source=x");
  expect(location).not.toContain("evil.example.com");

  await expect
    .poll(async () => {
      const { count, error } = await admin
        .from("analytics_events")
        .select("id", { count: "exact", head: true })
        .eq("site_id", siteId)
        .eq("redirect_slug", validSlug);
      assertNoError(error);
      return count ?? 0;
    })
    .toBe(1);

  expect((await request.get("http://localhost:3000/go/missing-runtime", { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.get(`http://localhost:3000/go/${inactiveSlug}`, { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.get(`http://localhost:3000/go/${unsafeSlug}`, { maxRedirects: 0 })).status()).toBe(404);

  const windowStartedAt = new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString();
  await consumeRateLimit(`redirect:${siteId}:${validSlug}`, windowStartedAt, 600, 601);
  const countBefore = await redirectEventCount(validSlug);
  const rateLimitedRedirect = await request.get(`http://localhost:3000/go/${validSlug}`, {
    maxRedirects: 0,
  });
  expect(rateLimitedRedirect.status()).toBe(302);
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(await redirectEventCount(validSlug)).toBe(countBefore);
});

test("cron rollup and authenticated dashboard use real Local data", async ({ page, request }) => {
  const targetDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const occurredAt = `${targetDate}T12:00:00.000Z`;
  const { error: insertError } = await admin.from("analytics_events").insert({
    workspace_id: workspaceId,
    site_id: siteId,
    event_id: randomUUID(),
    event_name: "tool_complete",
    occurred_at: occurredAt,
    received_at: occurredAt,
    anonymous_id: `browser-${runId}`,
    session_id: `session-${runId}`,
  });
  assertNoError(insertError);

  expect((await request.post("http://localhost:3000/api/cron/analytics-rollup")).status()).toBe(401);
  const cron = await request.post("http://localhost:3000/api/cron/analytics-rollup", {
    headers: { Authorization: `Bearer ${serverEnv.CRON_SECRET}` },
  });
  expect(cron.status()).toBe(200);

  const { data: rollup, error: rollupError } = await admin
    .from("analytics_daily_rollups")
    .select("completions")
    .eq("site_id", siteId)
    .eq("date", targetDate)
    .single();
  assertNoError(rollupError);
  expect(Number(rollup.completions)).toBeGreaterThanOrEqual(1);

  await page.goto("http://localhost:3000/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(bootstrapEnv.LOCAL_BOOTSTRAP_EMAIL);
  await page.getByLabel("Password").fill(bootstrapEnv.LOCAL_BOOTSTRAP_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  const completions = page.locator("section").filter({ hasText: "Completions 30d" }).locator("p").nth(1);
  await expect(completions).toBeVisible();
  expect(Number(await completions.textContent())).toBeGreaterThan(0);
  await page.goto("http://localhost:3000/sites");
  await expect(page.getByRole("heading", { name: "Today's Color" })).toBeVisible();
});

function analyticsBody(siteKey: string) {
  return {
    siteKey,
    events: [
      {
        schemaVersion: 1 as const,
        eventId: randomUUID(),
        eventName: "page_view" as const,
        occurredAt: new Date().toISOString(),
        pageUrl: "http://localhost:3001/",
        sessionId: `session-${runId}`,
        anonymousId: `anonymous-${runId}`,
        deviceType: "unknown" as const,
        properties: {} as Record<string, string | number | boolean | null>,
        consent: "unknown" as const,
      },
    ],
  };
}

async function postAnalytics(
  request: APIRequestContext,
  input: { body: ReturnType<typeof analyticsBody>; siteKey: string; origin: string },
) {
  return request.post("http://localhost:3000/api/v1/events", {
    headers: {
      Origin: input.origin,
      "Content-Type": "application/json",
      "X-Site-Key": input.siteKey,
    },
    data: input.body,
  });
}

async function expectSafeError(
  response: Awaited<ReturnType<APIRequestContext["post"]>>,
  status: number,
  code: string,
) {
  expect(response.status()).toBe(status);
  const body = (await response.json()) as unknown;
  expect(body).toMatchObject({ error: { code } });
  expect(JSON.stringify(body)).not.toMatch(/stack|postgres|service_role|sb_secret_/i);
}

async function consumeRateLimit(
  key: string,
  windowStartedAt: string,
  limit: number,
  count: number,
) {
  for (let offset = 0; offset < count; offset += 50) {
    const batchSize = Math.min(50, count - offset);
    const results = await Promise.all(
      Array.from({ length: batchSize }, () =>
        admin.rpc("consume_rate_limit", {
          bucket_key: key,
          window_started_at: windowStartedAt,
          max_count: limit,
        }),
      ),
    );
    results.forEach(({ error }) => assertNoError(error));
  }
}

async function redirectEventCount(slug: string) {
  const { count, error } = await admin
    .from("analytics_events")
    .select("id", { count: "exact", head: true })
    .eq("site_id", siteId)
    .eq("redirect_slug", slug);
  assertNoError(error);
  return count ?? 0;
}

function collectBrowserErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`console:${message.text()}`);
    }
  });
  page.on("pageerror", (error) => errors.push(`pageerror:${error.message}`));
  return errors;
}

function assertNoError(error: { message: string } | null): asserts error is null {
  if (error) {
    throw new Error(error.message);
  }
}
