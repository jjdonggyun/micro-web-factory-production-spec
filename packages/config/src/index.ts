import { z } from "zod";
import { appEnvironmentSchema } from "@factory/contracts";

const optionalUrlSchema = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url().optional(),
);

export const publicEnvSchema = z.object({
  APP_ENV: appEnvironmentSchema.default("local"),
  APP_URL: z.url(),
  ROOT_DOMAIN: z.string().min(1),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  SENTRY_DSN: optionalUrlSchema,
});

export const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(24),
  SOCIAL_TOKEN_ENCRYPTION_KEY_V1: z.string().min(32),
  SOCIAL_TOKEN_ACTIVE_KEY_VERSION: z.coerce.number().int().positive(),
  MARKETING_GLOBAL_ENABLED: z.coerce.boolean().default(false),
  PUBLISHING_GLOBAL_ENABLED: z.coerce.boolean().default(false),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export const sitePublicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_KEY: z.string().min(16),
  NEXT_PUBLIC_CONTROL_API_URL: z.url(),
  NEXT_PUBLIC_SITE_URL: z.url(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type SitePublicEnv = z.infer<typeof sitePublicEnvSchema>;

export function parsePublicEnv(input: NodeJS.ProcessEnv): PublicEnv {
  return publicEnvSchema.parse(input);
}

export function parseServerEnv(input: NodeJS.ProcessEnv): ServerEnv {
  return serverEnvSchema.parse(input);
}

export function parseSitePublicEnv(input: NodeJS.ProcessEnv): SitePublicEnv {
  return sitePublicEnvSchema.parse(input);
}

export function validateProductionEnv(input: NodeJS.ProcessEnv): ServerEnv {
  const env = parseServerEnv(input);
  if (env.APP_ENV !== "production") {
    return env;
  }

  if (env.MARKETING_GLOBAL_ENABLED || env.PUBLISHING_GLOBAL_ENABLED) {
    return env;
  }

  return env;
}
