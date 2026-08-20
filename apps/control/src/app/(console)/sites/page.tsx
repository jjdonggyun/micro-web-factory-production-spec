import { EmptyState, StatusPill } from "@factory/ui";
import { createControlServerClient } from "@/lib/supabase/server";

export default async function SitesPage() {
  const sites = await getSites();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950">Sites</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Site records are workspace-scoped and protected by database authorization. Deployable site
          applications are generated from the shared template.
        </p>
      </div>
      {sites.length > 0 ? (
        <div className="space-y-3">
          {sites.map((site) => (
            <section key={site.id} className="rounded-lg border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">{site.name}</h2>
                  <p className="mt-1 text-sm text-zinc-600">{site.slug}</p>
                </div>
                <StatusPill tone={site.status === "ACTIVE" ? "success" : "warning"}>
                  {site.status}
                </StatusPill>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState title="No production site records loaded">
          Register a site through an authorized Control Plane workflow before deploying its generated
          application.
        </EmptyState>
      )}
    </div>
  );
}

async function getSites() {
  const supabase = await createControlServerClient();
  const { data, error } = await supabase
    .from("sites")
    .select("id, name, slug, status")
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  return data ?? [];
}
