import { randomBytes } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { parseLocalBootstrapEnv, parseServerEnv, parseSitePublicEnv } from "@factory/config";
import { createSupabaseAdminClient } from "@factory/db";
import { getRootLocalEnvPath, loadRootLocalEnv } from "./lib/local-env";

loadRootLocalEnv();

const generatedBootstrapPassword = process.env.LOCAL_BOOTSTRAP_PASSWORD
  ? undefined
  : `${randomBytes(32).toString("base64url")}Aa1!`;
process.env.LOCAL_BOOTSTRAP_EMAIL ??= "owner@local.test";
process.env.LOCAL_BOOTSTRAP_PASSWORD ??= generatedBootstrapPassword;

const serverEnv = parseServerEnv(process.env);
const siteEnv = parseSitePublicEnv(process.env);
const bootstrapEnv = parseLocalBootstrapEnv(process.env);
assertLocalSupabase(serverEnv.NEXT_PUBLIC_SUPABASE_URL);

const supabase = createSupabaseAdminClient({
  supabaseUrl: serverEnv.NEXT_PUBLIC_SUPABASE_URL,
  serviceRoleKey: serverEnv.SUPABASE_SERVICE_ROLE_KEY,
});

const user = await ensureLocalUser(
  bootstrapEnv.LOCAL_BOOTSTRAP_EMAIL,
  bootstrapEnv.LOCAL_BOOTSTRAP_PASSWORD,
);
const workspace = await ensureWorkspace(user.id);
await ensureOwnerMembership(workspace.id, user.id);
const site = await ensureTodaysColorSite(workspace.id, siteEnv.NEXT_PUBLIC_SITE_URL);
await recordBootstrapAudit(workspace.id, user.id, site.id);

const shouldWriteEnv = process.argv.includes("--write-env");
if (shouldWriteEnv) {
  await updateLocalEnvironment({
    NEXT_PUBLIC_SITE_KEY: site.site_public_key,
    LOCAL_BOOTSTRAP_EMAIL: bootstrapEnv.LOCAL_BOOTSTRAP_EMAIL,
    LOCAL_BOOTSTRAP_PASSWORD: bootstrapEnv.LOCAL_BOOTSTRAP_PASSWORD,
  });
}

console.log(
  JSON.stringify(
    {
      userId: user.id,
      workspaceId: workspace.id,
      siteId: site.id,
      siteSlug: site.slug,
      sitePublicKey: site.site_public_key,
      localEnvUpdated: shouldWriteEnv,
    },
    null,
    2,
  ),
);

async function ensureLocalUser(email: string, password: string) {
  const existing = await findUserByEmail(email);
  if (existing) {
    const { data, error } = await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
    });
    if (error) {
      throw error;
    }
    return data.user;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) {
    throw error;
  }
  return data.user;
}

async function findUserByEmail(email: string) {
  for (let page = 1; page <= 100; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 100 });
    if (error) {
      throw error;
    }
    const user = data.users.find(
      (candidate) => candidate.email?.toLowerCase() === email.toLowerCase(),
    );
    if (user || data.users.length < 100) {
      return user;
    }
  }
  throw new Error("Local Auth user lookup exceeded the expected page limit.");
}

async function ensureWorkspace(ownerUserId: string) {
  const { data: existing, error: lookupError } = await supabase
    .from("workspaces")
    .select("id, owner_user_id")
    .eq("slug", "local-factory")
    .maybeSingle();
  if (lookupError) {
    throw lookupError;
  }

  if (existing) {
    if (existing.owner_user_id !== ownerUserId) {
      const { error } = await supabase
        .from("workspaces")
        .update({ owner_user_id: ownerUserId })
        .eq("id", existing.id);
      if (error) {
        throw error;
      }
    }
    return existing;
  }

  const { data, error } = await supabase
    .from("workspaces")
    .insert({ name: "Local Factory", slug: "local-factory", owner_user_id: ownerUserId })
    .select("id, owner_user_id")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

async function ensureOwnerMembership(workspaceId: string, userId: string) {
  const { error } = await supabase.from("workspace_members").upsert(
    { workspace_id: workspaceId, user_id: userId, role: "OWNER" },
    { onConflict: "workspace_id,user_id" },
  );
  if (error) {
    throw error;
  }
}

async function ensureTodaysColorSite(workspaceId: string, siteUrl: string) {
  const allowedOrigins = getLocalOriginVariants(siteUrl);
  const { data: existing, error: lookupError } = await supabase
    .from("sites")
    .select("id, slug, site_public_key")
    .eq("workspace_id", workspaceId)
    .eq("slug", "todays-color")
    .maybeSingle();
  if (lookupError) {
    throw lookupError;
  }

  if (existing) {
    const { error } = await supabase
      .from("sites")
      .update({
        name: "Today's Color",
        status: "ACTIVE",
        allowed_origins: allowedOrigins,
        repository_path: "apps/site-todays-color",
        analytics_enabled: true,
        marketing_enabled: false,
      })
      .eq("id", existing.id);
    if (error) {
      throw error;
    }
    return existing;
  }

  const { data, error } = await supabase
    .from("sites")
    .insert({
      workspace_id: workspaceId,
      name: "Today's Color",
      slug: "todays-color",
      status: "ACTIVE",
      site_public_key: `site_pk_${randomBytes(24).toString("base64url")}`,
      allowed_origins: allowedOrigins,
      repository_path: "apps/site-todays-color",
      analytics_enabled: true,
      marketing_enabled: false,
    })
    .select("id, slug, site_public_key")
    .single();
  if (error) {
    throw error;
  }
  return data;
}

async function recordBootstrapAudit(workspaceId: string, userId: string, siteId: string) {
  const { error } = await supabase.from("audit_logs").insert({
    workspace_id: workspaceId,
    actor_type: "SYSTEM",
    actor_user_id: userId,
    action: "local.bootstrap",
    entity_type: "site",
    entity_id: siteId,
    metadata: { siteSlug: "todays-color" },
  });
  if (error) {
    throw error;
  }
}

function assertLocalSupabase(value: string) {
  const url = new URL(value);
  if (serverEnv.APP_ENV !== "local" || !["127.0.0.1", "localhost"].includes(url.hostname)) {
    throw new Error("Local bootstrap refuses to run outside a local Supabase environment.");
  }
}

function getLocalOriginVariants(siteUrl: string): string[] {
  const url = new URL(siteUrl);
  const origins = new Set([url.origin]);
  if (url.hostname === "localhost") {
    url.hostname = "127.0.0.1";
    origins.add(url.origin);
  } else if (url.hostname === "127.0.0.1") {
    url.hostname = "localhost";
    origins.add(url.origin);
  }
  return [...origins];
}

async function updateLocalEnvironment(values: Record<string, string>) {
  const envPath = getRootLocalEnvPath();
  let next = "";
  try {
    next = await readFile(envPath, "utf8");
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
      throw error;
    }
  }
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    const matcher = new RegExp(`^${key}=.*$`, "m");
    next = matcher.test(next)
      ? next.replace(matcher, line)
      : `${next.trimEnd()}${next.trim() ? "\n" : ""}${line}\n`;
  }
  const temporaryPath = join(dirname(envPath), ".env.local.bootstrap.tmp");
  await writeFile(temporaryPath, next, { encoding: "utf8", mode: 0o600 });
  await rename(temporaryPath, envPath);
}
