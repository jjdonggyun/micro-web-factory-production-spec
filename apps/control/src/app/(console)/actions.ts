"use server";

import { redirect } from "next/navigation";
import { createControlServerClient } from "@/lib/supabase/server";

export async function signOutAction() {
  const supabase = await createControlServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
