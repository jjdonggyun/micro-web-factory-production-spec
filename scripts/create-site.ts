import { cp, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const inputSchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  locale: z.string().min(2).max(20).default("ko-KR"),
  timezone: z.string().min(1).max(80).default("Asia/Seoul"),
  category: z.string().min(1).max(80).default("utility"),
});

const root = fileURLToPath(new URL("..", import.meta.url));
const input = inputSchema.parse(parseArgs(process.argv.slice(2)));
const templateDirectory = resolve(root, "apps/site-template");
const targetDirectory = resolve(root, `apps/site-${input.slug}`);

await cp(templateDirectory, targetDirectory, {
  recursive: true,
  force: false,
  errorOnExist: true,
  filter: (source) => !/[\\/](?:node_modules|\.next|dist)(?:[\\/]|$)/.test(source),
});

const packagePath = resolve(targetDirectory, "package.json");
const packageJson = JSON.parse(await readFile(packagePath, "utf8")) as Record<string, unknown>;
packageJson.name = `@factory/site-${input.slug}`;
await writeFile(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`, "utf8");

await writeFile(
  resolve(targetDirectory, "src/site.config.ts"),
  `import { defineSite } from "@factory/site-core";\n\nexport default defineSite({\n  slug: ${JSON.stringify(input.slug)},\n  name: ${JSON.stringify(input.name)},\n  defaultLocale: ${JSON.stringify(input.locale)},\n  timezone: ${JSON.stringify(input.timezone)},\n  category: ${JSON.stringify(input.category)},\n  seo: {\n    title: ${JSON.stringify(input.name)},\n    description: ${JSON.stringify(`${input.name} micro web service.`)},\n  },\n  analytics: { enabled: true },\n  sharing: { enabled: true },\n});\n`,
  "utf8",
);

await writeFile(
  resolve(targetDirectory, ".env.example"),
  "NEXT_PUBLIC_SITE_KEY=site_public_key_from_control_plane\nNEXT_PUBLIC_CONTROL_API_URL=http://localhost:3000\nNEXT_PUBLIC_SITE_URL=http://localhost:3001\n",
  "utf8",
);

await writeFile(
  resolve(targetDirectory, "README.md"),
  `# ${input.name}\n\nGenerated from \`apps/site-template\`. Register the site in the Control Plane separately, then configure the three public environment variables from \`.env.example\`.\n`,
  "utf8",
);

console.log(
  JSON.stringify(
    {
      slug: input.slug,
      applicationPath: `apps/site-${input.slug}`,
      packageName: `@factory/site-${input.slug}`,
    },
    null,
    2,
  ),
);

function parseArgs(values: string[]): Record<string, string> {
  const parsed: Record<string, string> = {};
  for (let index = 0; index < values.length; index += 1) {
    const argument = values[index];
    if (!argument?.startsWith("--")) {
      throw new Error("Arguments must use --key=value or --key value syntax.");
    }

    const equalsIndex = argument.indexOf("=");
    if (equalsIndex > 2) {
      parsed[argument.slice(2, equalsIndex)] = argument.slice(equalsIndex + 1);
      continue;
    }

    const value = values[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for ${argument}.`);
    }
    parsed[argument.slice(2)] = value;
    index += 1;
  }
  return parsed;
}
