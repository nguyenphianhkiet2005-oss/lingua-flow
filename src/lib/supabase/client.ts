import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getPublicSupabaseConfig } from "./config";

let browserClient: SupabaseClient<Database> | undefined;

export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (typeof window === "undefined") {
    throw new Error("The Supabase browser client can only be created in a browser.");
  }

  if (!browserClient) {
    const config = getPublicSupabaseConfig();
    if (!config) {
      throw new Error(
        "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local.",
      );
    }

    browserClient = createBrowserClient<Database>(config.url, config.publishableKey);
  }

  return browserClient;
}
