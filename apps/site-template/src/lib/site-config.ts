import { parseSitePublicEnv } from "@factory/config";
import { siteRuntimeConfigSchema } from "@factory/site-core";

export function getSiteRuntimeConfig() {
  const env = parseSitePublicEnv(process.env);
  return siteRuntimeConfigSchema.parse({
    siteKey: env.NEXT_PUBLIC_SITE_KEY,
    controlApiUrl: env.NEXT_PUBLIC_CONTROL_API_URL,
    siteUrl: env.NEXT_PUBLIC_SITE_URL,
  });
}
