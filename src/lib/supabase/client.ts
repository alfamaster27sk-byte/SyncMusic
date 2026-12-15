import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";

let cachedClient: SupabaseClient | null = null;
let cachedKey = "";

export function createClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  const signature = `${url}::${anonKey}`;
  if (cachedClient && cachedKey === signature) {
    return cachedClient;
  }

  cachedClient = createBrowserClient(url, anonKey);
  cachedKey = signature;
  return cachedClient;
}

export function resetClientCache(): void {
  cachedClient = null;
  cachedKey = "";
}
