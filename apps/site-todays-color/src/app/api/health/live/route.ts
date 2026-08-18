import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "site-todays-color",
    checkedAt: new Date().toISOString(),
    checks: {
      process: { ok: true },
    },
  });
}
