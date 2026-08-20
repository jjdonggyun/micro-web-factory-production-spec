import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseServerEnv } from "@factory/config";
import { createSupabaseAdminClient, type Database } from "@factory/db";

const envPath = resolve(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const env = parseServerEnv(process.env);
const runId = randomBytes(6).toString("hex");
const password = `${randomBytes(24).toString("base64url")}Aa1!`;
const admin = createSupabaseAdminClient({
  supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
  serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
});

type TestIdentity = {
  user: User;
  email: string;
  client: SupabaseClient<Database>;
};

const identities: TestIdentity[] = [];
let ownerA: TestIdentity;
let ownerB: TestIdentity;
let adminA: TestIdentity;
let editorA: TestIdentity;
let viewerA: TestIdentity;
let workspaceAId: string;
let workspaceBId: string;
let siteAId: string;

beforeAll(async () => {
  const createdIdentities = await Promise.all(
    ["owner-a", "owner-b", "admin-a", "editor-a", "viewer-a"].map(createIdentity),
  );
  ownerA = required(createdIdentities[0]);
  ownerB = required(createdIdentities[1]);
  adminA = required(createdIdentities[2]);
  editorA = required(createdIdentities[3]);
  viewerA = required(createdIdentities[4]);
  identities.push(ownerA, ownerB, adminA, editorA, viewerA);

  const { data: workspaces, error: workspaceError } = await admin
    .from("workspaces")
    .insert([
      { name: "Integration A", slug: `integration-a-${runId}`, owner_user_id: ownerA.user.id },
      { name: "Integration B", slug: `integration-b-${runId}`, owner_user_id: ownerB.user.id },
    ])
    .select("id, slug");
  assertNoError(workspaceError);
  workspaceAId = required(workspaces.find((row) => row.slug === `integration-a-${runId}`)).id;
  workspaceBId = required(workspaces.find((row) => row.slug === `integration-b-${runId}`)).id;

  const { error: membershipError } = await admin.from("workspace_members").insert([
    { workspace_id: workspaceAId, user_id: ownerA.user.id, role: "OWNER" },
    { workspace_id: workspaceAId, user_id: adminA.user.id, role: "ADMIN" },
    { workspace_id: workspaceAId, user_id: editorA.user.id, role: "EDITOR" },
    { workspace_id: workspaceAId, user_id: viewerA.user.id, role: "VIEWER" },
    { workspace_id: workspaceBId, user_id: ownerB.user.id, role: "OWNER" },
  ]);
  assertNoError(membershipError);

  const { data: site, error: siteError } = await admin
    .from("sites")
    .insert({
      workspace_id: workspaceAId,
      name: "Integration Site",
      slug: `integration-site-${runId}`,
      status: "ACTIVE",
      site_public_key: `site_pk_${randomBytes(24).toString("base64url")}`,
      allowed_origins: ["http://localhost:3001"],
    })
    .select("id")
    .single();
  assertNoError(siteError);
  siteAId = site.id;
});

afterAll(async () => {
  if (workspaceAId && workspaceBId) {
    await admin.from("workspaces").delete().in("id", [workspaceAId, workspaceBId]);
  }
  await Promise.all(identities.map((identity) => admin.auth.admin.deleteUser(identity.user.id)));
});

describe("Local Supabase RLS", () => {
  it("blocks anonymous workspace reads", async () => {
    const anonymous = createClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data, error } = await anonymous.from("workspaces").select("id");
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });

  it("allows Workspace A but hides Workspace B from User A", async () => {
    const { data, error } = await ownerA.client.from("workspaces").select("id");
    assertNoError(error);
    expect(data.map((row) => row.id)).toContain(workspaceAId);
    expect(data.map((row) => row.id)).not.toContain(workspaceBId);
  });

  it("prevents VIEWER and EDITOR from site administration", async () => {
    const viewerResult = await viewerA.client
      .from("sites")
      .update({ name: "Viewer mutation" })
      .eq("id", siteAId)
      .select("id");
    assertNoError(viewerResult.error);
    expect(viewerResult.data).toEqual([]);

    const editorResult = await editorA.client
      .from("sites")
      .update({ name: "Editor mutation" })
      .eq("id", siteAId)
      .select("id");
    assertNoError(editorResult.error);
    expect(editorResult.data).toEqual([]);
  });

  it("allows EDITOR redirect management within the same workspace only", async () => {
    const { data, error } = await editorA.client
      .from("redirect_links")
      .insert({
        workspace_id: workspaceAId,
        site_id: siteAId,
        slug: `editor-${runId}`,
        target_url: "https://example.com/editor",
      })
      .select("id")
      .single();
    assertNoError(error);
    expect(data.id).toMatch(/[0-9a-f-]{36}/);

    const crossWorkspace = await editorA.client.from("redirect_links").insert({
      workspace_id: workspaceBId,
      site_id: siteAId,
      slug: `cross-${runId}`,
      target_url: "https://example.com/cross",
    });
    expect(crossWorkspace.error).not.toBeNull();
  });

  it("allows ADMIN site updates and OWNER workspace updates", async () => {
    const adminResult = await adminA.client
      .from("sites")
      .update({ name: "Admin updated" })
      .eq("id", siteAId)
      .select("name")
      .single();
    assertNoError(adminResult.error);
    expect(adminResult.data.name).toBe("Admin updated");

    const ownerResult = await ownerA.client
      .from("workspaces")
      .update({ name: "Owner updated" })
      .eq("id", workspaceAId)
      .select("name")
      .single();
    assertNoError(ownerResult.error);
    expect(ownerResult.data.name).toBe("Owner updated");
  });

  it("denies service-only RPCs to anon and authenticated users", async () => {
    const args = {
      bucket_key: `forbidden:${runId}`,
      window_started_at: new Date().toISOString(),
      max_count: 1,
    };
    const authenticatedResult = await ownerA.client.rpc("consume_rate_limit", args);
    expect(authenticatedResult.error).not.toBeNull();

    const anonymous = createClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const anonymousResult = await anonymous.rpc("consume_rate_limit", args);
    expect(anonymousResult.error).not.toBeNull();
  });
});

describe("Local Supabase service RPCs", () => {
  it("atomically enforces rate limits", async () => {
    const args = {
      bucket_key: `service:${runId}`,
      window_started_at: new Date().toISOString(),
      max_count: 1,
    };
    const first = await admin.rpc("consume_rate_limit", args);
    const second = await admin.rpc("consume_rate_limit", args);
    assertNoError(first.error);
    assertNoError(second.error);
    expect(first.data).toBe(true);
    expect(second.data).toBe(false);
  });

  it("rolls up analytics and deletes expired raw events", async () => {
    const targetDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const occurredAt = `${targetDate}T12:00:00.000Z`;
    const expiredId = randomUUID();
    const { error: insertError } = await admin.from("analytics_events").insert([
      {
        id: randomUUID(),
        workspace_id: workspaceAId,
        site_id: siteAId,
        event_id: randomUUID(),
        event_name: "page_view",
        occurred_at: occurredAt,
        received_at: occurredAt,
        anonymous_id: `visitor-${runId}`,
        session_id: `session-${runId}`,
      },
      {
        id: expiredId,
        workspace_id: workspaceAId,
        site_id: siteAId,
        event_id: randomUUID(),
        event_name: "page_view",
        occurred_at: "2020-01-01T00:00:00.000Z",
        received_at: "2020-01-01T00:00:00.000Z",
      },
    ]);
    assertNoError(insertError);

    const rollup = await admin.rpc("rollup_analytics_daily", { target_date: targetDate });
    assertNoError(rollup.error);
    const { data: rollupRow, error: rollupReadError } = await admin
      .from("analytics_daily_rollups")
      .select("pageviews, visitors, sessions")
      .eq("site_id", siteAId)
      .eq("date", targetDate)
      .single();
    assertNoError(rollupReadError);
    expect(Number(rollupRow.pageviews)).toBe(1);
    expect(Number(rollupRow.visitors)).toBe(1);
    expect(Number(rollupRow.sessions)).toBe(1);

    const memberRead = await ownerA.client
      .from("analytics_daily_rollups")
      .select("site_id")
      .eq("site_id", siteAId);
    assertNoError(memberRead.error);
    expect(memberRead.data).toHaveLength(1);

    const retention = await admin.rpc("delete_expired_analytics_events", { retain_days: 90 });
    assertNoError(retention.error);
    expect(retention.data).toBeGreaterThanOrEqual(1);
    const { data: expired } = await admin
      .from("analytics_events")
      .select("id")
      .eq("id", expiredId)
      .maybeSingle();
    expect(expired).toBeNull();
  });
});

async function createIdentity(role: string): Promise<TestIdentity> {
  const email = `${role}-${runId}@integration.local`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  assertNoError(error);
  const client = createClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const signIn = await client.auth.signInWithPassword({ email, password });
  assertNoError(signIn.error);
  return { user: data.user, email, client };
}

function assertNoError(error: { message: string } | null): asserts error is null {
  if (error) {
    throw new Error(error.message);
  }
}

function required<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error("Expected integration fixture was not created.");
  }
  return value;
}
