import { NextResponse } from "next/server";
import { parseServerEnv } from "@factory/config";
import { createControlAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const env = parseServerEnv(process.env);
  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const targetDate = getTargetDate();
  const supabase = createControlAdminClient();
  const { error: rollupError } = await supabase.rpc("rollup_analytics_daily", {
    target_date: targetDate,
  });
  const { error: retentionError } = await supabase.rpc("delete_expired_analytics_events", {
    retain_days: 90,
  });

  if (rollupError || retentionError) {
    return NextResponse.json(
      { error: "Analytics rollup failed." },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, targetDate });
}

function getTargetDate() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
