import { ShieldCheck } from "lucide-react";
import { StatusPill } from "@factory/ui";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-6">
      <section className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-zinc-950 text-white">
            <ShieldCheck size={20} aria-hidden />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-zinc-950">Control Plane</h1>
            <p className="text-sm text-zinc-600">OWNER bootstrap and Supabase Auth entry point.</p>
          </div>
        </div>
        <div className="mt-8">
          <StatusPill tone="warning">Public signup disabled</StatusPill>
          <p className="mt-4 text-sm leading-6 text-zinc-600">
            Phase 0 intentionally does not expose public signup. Create the OWNER account in
            Supabase Auth, then enable the invite/bootstrap flow in the next implementation step.
          </p>
        </div>
      </section>
    </main>
  );
}
