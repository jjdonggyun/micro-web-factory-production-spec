import { redirect } from "next/navigation";
import { LogIn, ShieldCheck } from "lucide-react";
import { Button, StatusPill } from "@factory/ui";
import { createControlServerClient } from "@/lib/supabase/server";
import { signInAction } from "./actions";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const errorMessages: Record<string, string> = {
  invalid_credentials: "The email or password is not valid.",
  workspace_access_required: "This account does not have Control Plane access.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const supabase = await createControlServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .limit(1)
      .maybeSingle();
    if (membership) {
      redirect("/dashboard");
    }
  }

  const { error } = await searchParams;
  const message = error ? errorMessages[error] : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-6">
      <section className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-zinc-950 text-white">
            <ShieldCheck size={20} aria-hidden />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-zinc-950">Control Plane</h1>
            <p className="text-sm text-zinc-600">Sign in with an invited operator account.</p>
          </div>
        </div>
        <div className="mt-6">
          <StatusPill tone="warning">Public signup disabled</StatusPill>
        </div>
        {message ? (
          <p role="alert" className="mt-5 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {message}
          </p>
        ) : null}
        <form action={signInAction} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-zinc-800">
            Email
            <input
              className="mt-2 h-10 w-full rounded-md border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-500"
              type="email"
              name="email"
              autoComplete="email"
              required
            />
          </label>
          <label className="block text-sm font-medium text-zinc-800">
            Password
            <input
              className="mt-2 h-10 w-full rounded-md border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-500"
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <Button className="w-full" type="submit">
            <LogIn size={17} aria-hidden />
            Sign in
          </Button>
        </form>
      </section>
    </main>
  );
}
