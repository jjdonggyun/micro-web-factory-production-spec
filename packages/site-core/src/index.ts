import { z } from "zod";

export const siteDefinitionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  name: z.string().min(1).max(120),
  defaultLocale: z.string().min(2).max(20),
  timezone: z.string().min(1).max(80),
  category: z.string().min(1).max(80),
  seo: z.object({
    title: z.string().min(1).max(120),
    description: z.string().min(1).max(320),
  }),
  analytics: z.object({ enabled: z.boolean() }),
  sharing: z.object({ enabled: z.boolean() }),
});

export type SiteDefinition = z.infer<typeof siteDefinitionSchema>;

export function defineSite(input: SiteDefinition): SiteDefinition {
  return siteDefinitionSchema.parse(input);
}

export const siteRuntimeConfigSchema = z.object({
  siteKey: z.string().min(16),
  controlApiUrl: z.url(),
  siteUrl: z.url(),
});

export type SiteRuntimeConfig = z.infer<typeof siteRuntimeConfigSchema>;

export function buildCanonicalUrl(config: SiteRuntimeConfig, path: string): string {
  const url = new URL(path, config.siteUrl);
  return url.toString();
}

export type UtmInput = {
  source?: string | undefined;
  medium?: string | undefined;
  campaign?: string | undefined;
  content?: string | undefined;
};

export function buildUtmUrl(targetUrl: string, utm: UtmInput): string {
  const url = new URL(targetUrl);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Redirect targets must be credential-free HTTP(S) URLs.");
  }
  setParam(url, "utm_source", utm.source);
  setParam(url, "utm_medium", utm.medium);
  setParam(url, "utm_campaign", utm.campaign);
  setParam(url, "utm_content", utm.content);
  return url.toString();
}

export function buildRedirectUrl(controlApiUrl: string, slug: string): string {
  if (!/^[a-zA-Z0-9-]{1,120}$/.test(slug)) {
    throw new Error("Invalid redirect slug.");
  }
  return new URL(`/go/${slug}`, controlApiUrl).toString();
}

function setParam(url: URL, key: string, value?: string) {
  if (value && value.trim().length > 0) {
    url.searchParams.set(key, value);
  }
}

export interface AssetStorage {
  put(input: PutAssetInput): Promise<StoredAsset>;
  remove(key: string): Promise<void>;
  createPublicUrl(key: string): string;
  createSignedUrl(key: string, expiresInSeconds: number): Promise<string>;
}

export interface PutAssetInput {
  key: string;
  contentType: string;
  body: Uint8Array;
}

export interface StoredAsset {
  key: string;
  publicUrl: string | null;
  sizeBytes: number;
  sha256: string;
}
