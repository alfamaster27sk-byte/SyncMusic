"use client";

import React, { useEffect, useState } from "react";
import { Pause, SkipForward } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import { fetchMyProfile } from "@/lib/profile/profileActions";
import { useMusicSyncRoom } from "@/hooks/useMusicSyncRoom";
import type { UserProfile } from "@/types/syncmusic";

export default function WidgetPipPage() {
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    if (!supabase) return;
    supabase.auth.getUser().then(async ({ data }) => {
      if (data.user) setMyProfile(await fetchMyProfile(data.user.id));
    });
  }, []);

  const { friendsOnline, incomingSignal } = useMusicSyncRoom(myProfile);
  const active =
    Object.values(friendsOnline).find((f) => f.track !== null) ?? null;

  const listeners = active
    ? Object.values(friendsOnline)
        .filter((u) => u.listeningToHostId === active.userId)
        .map((u) => u.avatarUrl)
        .filter(Boolean)
    : [];

  return (
    <div
      data-tauri-drag-region
      className="w-screen h-screen p-2.5 bg-[#0e0e14]/85 backdrop-blur-3xl rounded-[24px] border border-white/[0.18] shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.28)] flex items-center gap-3 overflow-hidden select-none"
    >
      <div className="relative w-[84px] h-[84px] rounded-[16px] overflow-hidden shrink-0 border border-white/15">
        <img
          src={active?.track?.coverUrl || "/demo/cover-1.png"}
          alt=""
          className="w-full h-full object-cover"
        />
        {incomingSignal && (
          <div className="absolute bottom-1 right-1 w-8 h-8 rounded-full p-0.5 bg-white/30 backdrop-blur-xl">
            <img
              src={incomingSignal.senderAvatarUrl || "/icons/icon-192.png"}
              alt=""
              className="w-full h-full rounded-full object-cover"
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-black/90 flex items-center justify-center">
              {incomingSignal.action === "pause_req" ? (
                <Pause className="w-2 h-2 fill-white" />
              ) : (
                <SkipForward className="w-2 h-2 fill-white" />
              )}
            </span>
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-bold truncate text-white">
          {active?.track?.title || "SyncMusic"}
        </p>
        <p className="text-[11px] truncate text-white/60 mb-2">
          {active?.track?.artist || "Ожидание эфира"}
        </p>
        <div className="flex items-center -space-x-1.5">
          {listeners.slice(0, 4).map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt=""
              className="w-5 h-5 rounded-full object-cover ring-1 ring-black/80"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
