"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createControlServerClient } from "@/lib/supabase/server";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export async function signInAction(formData: FormData) {
  const credentials = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!credentials.success) {
    redirect("/login?error=invalid_credentials");
  }

  const supabase = await createControlServerClient();
  const { error: signInError } = await supabase.auth.signInWithPassword(credentials.data);
  if (signInError) {
    redirect("/login?error=invalid_credentials");
  }

  const { data: membership, error: membershipError } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .limit(1)
    .maybeSingle();
  if (membershipError || !membership) {
    await supabase.auth.signOut();
    redirect("/login?error=workspace_access_required");
  }

  redirect("/dashboard");
}
