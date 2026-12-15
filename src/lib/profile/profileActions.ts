import { createClient } from "@/lib/supabase/client";
import type { FriendshipRecord, UserProfile } from "@/types/syncmusic";

export async function compressImageToWebP(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - minSide) / 2;
  const sy = (bitmap.height - minSide) / 2;
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, 256, 256);
  bitmap.close();

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("WebP conversion failed"))),
      "image/webp",
      0.84
    );
  });
}

export async function uploadUserAvatar(userId: string, file: File): Promise<string> {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");

  const webpBlob = await compressImageToWebP(file);
  const filePath = `${userId}/avatar_${Date.now()}.webp`;

  const { error } = await supabase.storage
    .from("avatars")
    .upload(filePath, webpBlob, { contentType: "image/webp", upsert: true });

  if (error) throw error;

  const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
  const { error: updateErr } = await supabase
    .from("profiles")
    .update({ avatar_url: data.publicUrl })
    .eq("id", userId);

  if (updateErr) throw updateErr;
  return data.publicUrl;
}

export async function fetchMyProfile(userId: string): Promise<UserProfile | null> {
  const supabase = createClient();
  if (!supabase) return null;
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  return (data as UserProfile) ?? null;
}

export async function checkUsernameAvailable(candidate: string): Promise<boolean> {
  const supabase = createClient();
  if (!supabase) return false;
  const { data, error } = await supabase.rpc("is_username_available", {
    candidate,
  });
  if (error) return false;
  return Boolean(data);
}

export async function updateMyProfile(
  userId: string,
  patch: Partial<Pick<UserProfile, "username" | "nickname" | "bio" | "hide_from_search">>
): Promise<UserProfile> {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");

  const cleanPatch = { ...patch };
  if (cleanPatch.username !== undefined) {
    cleanPatch.username = cleanPatch.username.trim().replace(/^@/, "").toLowerCase();
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(cleanPatch)
    .eq("id", userId)
    .select("*")
    .single();

  if (error) throw error;
  return data as UserProfile;
}

export async function findUserByExactUsername(searchTag: string): Promise<UserProfile | null> {
  const supabase = createClient();
  if (!supabase) return null;
  const clean = searchTag.trim().replace(/^@/, "").toLowerCase();
  if (clean.length < 3) return null;

  const { data, error } = await supabase.rpc("find_user_by_exact_username", {
    search_tag: clean,
  });
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return { ...(data[0] as UserProfile), hide_from_search: false };
}

export async function fetchFriendships(myId: string): Promise<FriendshipRecord[]> {
  const supabase = createClient();
  if (!supabase) return [];

  const { data: rows, error } = await supabase
    .from("friendships")
    .select("*")
    .or(`user_id.eq.${myId},friend_id.eq.${myId}`)
    .order("created_at", { ascending: false });

  if (error || !rows || rows.length === 0) return [];

  const otherIds = Array.from(
    new Set(rows.map((r) => (r.user_id === myId ? r.friend_id : r.user_id)))
  );

  const { data: profiles } = await supabase
    .from("profiles")
    .select("*")
    .in("id", otherIds);

  const profileMap = new Map<string, UserProfile>();
  (profiles ?? []).forEach((p) => profileMap.set(p.id, p as UserProfile));

  return rows.map((r) => ({
    ...(r as FriendshipRecord),
    otherProfile: profileMap.get(r.user_id === myId ? r.friend_id : r.user_id),
  }));
}

export async function sendFriendRequest(myId: string, friendId: string): Promise<void> {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");
  const { error } = await supabase
    .from("friendships")
    .insert({ user_id: myId, friend_id: friendId, status: "pending" });
  if (error) throw error;
}

export async function acceptFriendRequest(friendshipId: string): Promise<void> {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");
  const { error } = await supabase
    .from("friendships")
    .update({ status: "accepted" })
    .eq("id", friendshipId);
  if (error) throw error;
}

export async function removeFriendship(friendshipId: string): Promise<void> {
  const supabase = createClient();
  if (!supabase) throw new Error("Supabase не настроен");
  const { error } = await supabase.from("friendships").delete().eq("id", friendshipId);
  if (error) throw error;
}
