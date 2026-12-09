import "server-only";

import { redirect } from "next/navigation";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function getCurrentUserOrRedirect() {
  if (!getPublicSupabaseConfig()) redirect("/login?error=configuration");
  const supabase = await createSupabaseServerClient();

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw new Error(`Unable to verify the current user: ${error.message}`);
  if (!user) redirect("/login");

  return user;
}
