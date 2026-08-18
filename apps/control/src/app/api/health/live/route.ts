import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "control",
    appEnv: process.env.APP_ENV ?? "local",
    checkedAt: new Date().toISOString(),
    checks: {
      process: { ok: true },
    },
  });
}
