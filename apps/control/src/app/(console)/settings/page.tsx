import { StatusPill } from "@factory/ui";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-950">Settings</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Environment separation, kill switches, and production secrets are configured outside Git.
        </p>
      </div>
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Marketing Global Switch</p>
          <div className="mt-4"><StatusPill tone="neutral">Environment controlled</StatusPill></div>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-5">
          <p className="text-sm font-medium text-zinc-600">Publishing Global Switch</p>
          <div className="mt-4"><StatusPill tone="neutral">Environment controlled</StatusPill></div>
        </div>
      </section>
    </div>
  );
}
