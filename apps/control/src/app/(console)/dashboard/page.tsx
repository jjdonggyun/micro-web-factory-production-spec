import { EmptyState, StatusPill } from "@factory/ui";
import { createControlServerClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const kpi = await getKpi();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950">Dashboard</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-600">
          Foundation health for workspace-backed micro web operations. SNS publishing and analytics
          dashboards are intentionally gated until Phase 1 and later.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Visitors 30d</p>
          <p className="mt-3 text-3xl font-semibold text-zinc-950">{kpi.visitors}</p>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Pageviews 30d</p>
          <p className="mt-3 text-3xl font-semibold text-zinc-950">{kpi.pageviews}</p>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Completions 30d</p>
          <p className="mt-3 text-3xl font-semibold text-zinc-950">{kpi.completions}</p>
        </section>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Shares 30d</p>
          <p className="mt-3 text-3xl font-semibold text-zinc-950">{kpi.shares}</p>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Outbound Clicks 30d</p>
          <p className="mt-3 text-3xl font-semibold text-zinc-950">{kpi.outboundClicks}</p>
        </section>
        <section className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Publishing</p>
          <div className="mt-4"><StatusPill tone="neutral">Disabled</StatusPill></div>
        </section>
      </div>
      <EmptyState title="Phase 0 operating surface">
        Analytics ingestion, redirect tracking, and daily rollups are active Phase 1 surfaces.
        Content, calendar, and social publishing remain disabled until later phases.
      </EmptyState>
    </div>
  );
}

async function getKpi() {
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 30);
  const supabase = await createControlServerClient();
  const { data } = await supabase
    .from("analytics_daily_rollups")
    .select("visitors, pageviews, completions, shares, outbound_clicks")
    .gte("date", since.toISOString().slice(0, 10));

  return (data ?? []).reduce(
    (accumulator, row) => ({
      visitors: accumulator.visitors + Number(row.visitors),
      pageviews: accumulator.pageviews + Number(row.pageviews),
      completions: accumulator.completions + Number(row.completions),
      shares: accumulator.shares + Number(row.shares),
      outboundClicks: accumulator.outboundClicks + Number(row.outbound_clicks),
    }),
    { visitors: 0, pageviews: 0, completions: 0, shares: 0, outboundClicks: 0 },
  );
}
