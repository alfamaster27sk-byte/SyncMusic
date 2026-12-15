import { createClient } from "./client";

export async function loginWithGoogle() {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      queryParams: { prompt: "select_account" },
    },
  });
}

export async function sendEmailOtpCode(email: string) {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");
  return supabase.auth.signInWithOtp({
    email: email.trim().toLowerCase(),
    options: { shouldCreateUser: true },
  });
}

export async function verifyEmailOtpCode(email: string, token: string) {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");
  return supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: token.trim(),
    type: "email",
  });
}

export async function signOut() {
  const supabase = createClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
