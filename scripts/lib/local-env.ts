import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const rootLocalEnvPath = fileURLToPath(new URL("../../.env.local", import.meta.url));

export function loadRootLocalEnv(): void {
  if (existsSync(rootLocalEnvPath)) {
    process.loadEnvFile(rootLocalEnvPath);
  }
}

export function getRootLocalEnvPath(): string {
  return rootLocalEnvPath;
}
