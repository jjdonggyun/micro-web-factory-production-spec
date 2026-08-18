import { randomBytes } from "node:crypto";
import { z } from "zod";
import { parseServerEnv } from "@factory/config";
import { createSupabaseAdminClient } from "@factory/db";

const inputSchema = z.object({
  workspaceId: z.uuid(),
  name: z.string().min(1).max(120),
  slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  origin: z.url().refine((value) => ["http:", "https:"].includes(new URL(value).protocol)),
  repositoryPath: z.string().min(1).default("apps/site-todays-color"),
  status: z.enum(["DRAFT", "ACTIVE"]).default("ACTIVE"),
});

const args = parseArgs(process.argv.slice(2));
const input = inputSchema.parse({
  workspaceId: args["workspace-id"],
  name: args.name,
  slug: args.slug,
  origin: args.origin,
  repositoryPath: args["repository-path"] ?? "apps/site-todays-color",
  status: args.status ?? "ACTIVE",
});

const env = parseServerEnv(process.env);
const supabase = createSupabaseAdminClient({
  supabaseUrl: env.NEXT_PUBLIC_SUPABASE_URL,
  serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
});

const sitePublicKey = `site_pk_${randomBytes(24).toString("base64url")}`;
const { data, error } = await supabase
  .from("sites")
  .insert({
    workspace_id: input.workspaceId,
    name: input.name,
    slug: input.slug,
    status: input.status,
    site_public_key: sitePublicKey,
    allowed_origins: [new URL(input.origin).origin],
    repository_path: input.repositoryPath,
    analytics_enabled: true,
    marketing_enabled: false,
  })
  .select("id, site_public_key")
  .single();

if (error) {
  throw error;
}

await supabase.from("audit_logs").insert({
  workspace_id: input.workspaceId,
  actor_type: "SERVICE",
  action: "site.create",
  entity_type: "site",
  entity_id: data.id,
  metadata: {
    slug: input.slug,
    repositoryPath: input.repositoryPath,
  },
});

console.log(
  JSON.stringify(
    {
      id: data.id,
      sitePublicKey: data.site_public_key,
      allowedOrigin: new URL(input.origin).origin,
      environment: {
        NEXT_PUBLIC_SITE_KEY: data.site_public_key,
        NEXT_PUBLIC_CONTROL_API_URL: env.APP_URL,
        NEXT_PUBLIC_SITE_URL: input.origin,
      },
    },
    null,
    2,
  ),
);

function parseArgs(values: string[]) {
  const parsed: Record<string, string> = {};
  for (let index = 0; index < values.length; index += 2) {
    const key = values[index];
    const value = values[index + 1];
    if (!key?.startsWith("--") || !value) {
      throw new Error("Arguments must be provided as --key value pairs.");
    }
    parsed[key.slice(2)] = value;
  }
  return parsed;
}
