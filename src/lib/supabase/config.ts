const LS_URL_KEY = "syncmusic_supabase_url";
const LS_ANON_KEY = "syncmusic_supabase_anon_key";

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
  source: "env" | "localStorage" | "none";
}

export function getSupabaseConfig(): SupabaseRuntimeConfig {
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const envKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: "env" };
  }

  if (typeof window !== "undefined") {
    const lsUrl = window.localStorage.getItem(LS_URL_KEY)?.trim() || "";
    const lsKey = window.localStorage.getItem(LS_ANON_KEY)?.trim() || "";
    if (lsUrl && lsKey) {
      return { url: lsUrl, anonKey: lsKey, source: "localStorage" };
    }
  }

  return { url: "", anonKey: "", source: "none" };
}

export function saveLocalSupabaseConfig(url: string, anonKey: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LS_URL_KEY, url.trim().replace(/\/+$/, ""));
  window.localStorage.setItem(LS_ANON_KEY, anonKey.trim());
}

export function clearLocalSupabaseConfig(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(LS_URL_KEY);
  window.localStorage.removeItem(LS_ANON_KEY);
}

export function isSupabaseConfigured(): boolean {
  const cfg = getSupabaseConfig();
  return Boolean(cfg.url && cfg.anonKey);
}
