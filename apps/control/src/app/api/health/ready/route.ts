import { NextResponse } from "next/server";
import { parseServerEnv } from "@factory/config";
import { createControlAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const checkedAt = new Date().toISOString();
  const envResult = parseEnvSafely();

  if (!envResult.ok) {
    return NextResponse.json(
      {
        ok: false,
        service: "control",
        appEnv: process.env.APP_ENV ?? "local",
        checkedAt,
        checks: { env: { ok: false } },
      },
      { status: 503 },
    );
  }

  const supabase = createControlAdminClient();
  const { error } = await supabase.from("workspaces").select("id", { count: "exact", head: true });

  return NextResponse.json(
    {
      ok: !error,
      service: "control",
      appEnv: envResult.env.APP_ENV,
      checkedAt,
      checks: {
        env: { ok: true },
        database: { ok: !error },
      },
    },
    { status: error ? 503 : 200 },
  );
}

function parseEnvSafely():
  | { ok: true; env: ReturnType<typeof parseServerEnv> }
  | { ok: false } {
  try {
    return { ok: true, env: parseServerEnv(process.env) };
  } catch {
    return { ok: false };
  }
}
