import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "site-template",
    checkedAt: new Date().toISOString(),
    checks: {
      process: { ok: true },
    },
  });
}
