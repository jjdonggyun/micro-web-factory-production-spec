import { redirect } from "next/navigation";
import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  FileText,
  Globe2,
  LayoutDashboard,
  Settings,
  Share2,
} from "lucide-react";
import { createControlServerClient } from "@/lib/supabase/server";
import { signOutAction } from "./actions";

export const dynamic = "force-dynamic";

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, enabled: true },
  { href: "/sites", label: "Sites", icon: Globe2, enabled: true },
  { href: "/content", label: "Content", icon: FileText, enabled: false },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, enabled: false },
  { href: "/social-accounts", label: "Social Accounts", icon: Share2, enabled: false },
  { href: "/analytics", label: "Analytics", icon: BarChart3, enabled: false },
  { href: "/settings", label: "Settings", icon: Settings, enabled: true },
];

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createControlServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: membership, error } = await supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!membership) {
    redirect("/login?error=workspace_access_required");
  }

  return (
    <div className="min-h-screen bg-zinc-100">
      <aside className="fixed inset-y-0 left-0 hidden w-72 border-r border-zinc-200 bg-white px-4 py-5 lg:block">
        <div className="px-2">
          <p className="text-sm font-semibold text-zinc-950">Micro Web Factory</p>
          <p className="mt-1 text-xs text-zinc-500">Production Control Plane</p>
        </div>
        <nav className="mt-8 space-y-1">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.enabled ? item.href : "#"}
              aria-disabled={!item.enabled}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm ${
                item.enabled
                  ? "text-zinc-700 hover:bg-zinc-100"
                  : "cursor-not-allowed text-zinc-400"
              }`}
            >
              <item.icon size={17} aria-hidden />
              {item.label}
              {!item.enabled && <span className="ml-auto text-xs">Planned</span>}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="lg:pl-72">
        <header className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
          <div>
            <p className="text-sm font-medium text-zinc-950">Control Console</p>
            <p className="mt-1 text-xs text-zinc-500">{membership.role}</p>
          </div>
          <form action={signOutAction}>
            <button className="text-sm font-medium text-zinc-600 hover:text-zinc-950" type="submit">
              Sign out
            </button>
          </form>
        </header>
        <main className="px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
