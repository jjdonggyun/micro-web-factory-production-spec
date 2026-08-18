import { parseServerEnv, parseSitePublicEnv } from "@factory/config";

const target = process.argv[2] ?? "control";

if (target === "site") {
  parseSitePublicEnv(process.env);
  console.log("site environment is valid");
} else {
  parseServerEnv(process.env);
  console.log("control environment is valid");
}
