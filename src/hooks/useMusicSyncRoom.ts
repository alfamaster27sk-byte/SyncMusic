"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type {
  DeviceType,
  HostControlSignal,
  LivePresenceState,
  ReceivedPresenceState,
  ServiceType,
  TrackPayload,
  UserProfile,
} from "@/types/syncmusic";

const CHANNEL_NAME = "global_friends_music_sync";

export function detectClientDevice(): DeviceType {
  if (typeof navigator === "undefined") return "windows";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("iphone") || ua.includes("ipad")) return "iphone";
  if (ua.includes("android")) return "android";
  if (ua.includes("macintosh") || ua.includes("mac os")) return "macbook";
  return "windows";
}

export function computeLivePositionMs(state: ReceivedPresenceState): number {
  const track = state.track;
  if (!track) return 0;
  if (!track.isPlaying) return Math.min(track.durationMs, Math.max(0, track.positionMs));
  const elapsed = Math.max(0, performance.now() - state.receivedAtMonoMs);
  return Math.min(track.durationMs, Math.max(0, track.positionMs + elapsed));
}

export function useMusicSyncRoom(myProfile: UserProfile | null) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastSignalSentRef = useRef<number>(0);
  const trackDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const badgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [connected, setConnected] = useState(false);
  const [friendsOnline, setFriendsOnline] = useState<Record<string, ReceivedPresenceState>>({});
  const [incomingSignal, setIncomingSignal] = useState<HostControlSignal | null>(null);

  useEffect(() => {
    if (!myProfile?.id) return;
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase.channel(CHANNEL_NAME, {
      config: {
        presence: { key: myProfile.id },
        broadcast: { ack: false },
      },
    });

    channel.on("presence", { event: "sync" }, () => {
      const raw = channel.presenceState<LivePresenceState>();
      const nowMono = performance.now();
      const mapped: Record<string, ReceivedPresenceState> = {};

      Object.entries(raw).forEach(([uid, states]) => {
        if (states && states.length > 0) {
          const latest = states[states.length - 1];
          mapped[uid] = { ...latest, receivedAtMonoMs: nowMono };
        }
      });

      setFriendsOnline(mapped);
    });

    channel.on("broadcast", { event: "host_control_signal" }, ({ payload }) => {
      const sig = payload as HostControlSignal;
      if (!sig || sig.targetHostId !== myProfile.id) return;

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(12);
      }

      setIncomingSignal(sig);
      if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
      badgeTimerRef.current = setTimeout(() => {
        setIncomingSignal(null);
      }, 2500);
    });

    channel.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        setConnected(true);
        const initial: LivePresenceState = {
          userId: myProfile.id,
          username: myProfile.username,
          nickname: myProfile.nickname,
          avatarUrl: myProfile.avatar_url || "",
          service: "yandex",
          device: detectClientDevice(),
          listeningToHostId: null,
          audioRelayReady: false,
          track: null,
        };
        await channel.track(initial);
      } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
        setConnected(false);
      }
    });

    channelRef.current = channel;

    return () => {
      if (trackDebounceRef.current) clearTimeout(trackDebounceRef.current);
      if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
      setConnected(false);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [myProfile?.id, myProfile?.username, myProfile?.nickname, myProfile?.avatar_url]);

  const publishMyPresence = useCallback(
    (update: {
      service?: ServiceType;
      device?: DeviceType;
      listeningToHostId?: string | null;
      audioRelayReady?: boolean;
      track?: TrackPayload | null;
    }) => {
      if (!myProfile?.id) return;
      if (trackDebounceRef.current) clearTimeout(trackDebounceRef.current);

      trackDebounceRef.current = setTimeout(async () => {
        if (!channelRef.current) return;
        const payload: LivePresenceState = {
          userId: myProfile.id,
          username: myProfile.username,
          nickname: myProfile.nickname,
          avatarUrl: myProfile.avatar_url || "",
          service: update.service ?? "yandex",
          device: update.device ?? detectClientDevice(),
          listeningToHostId: update.listeningToHostId ?? null,
          audioRelayReady: update.audioRelayReady ?? false,
          track: update.track ?? null,
        };
        await channelRef.current.track(payload);
      }, 800);
    },
    [myProfile]
  );

  const sendSignalToHost = useCallback(
    async (targetHostId: string, action: "pause_req" | "next_req") => {
      if (!myProfile?.id || !channelRef.current) return;
      const now = Date.now();
      if (now - lastSignalSentRef.current < 800) return;
      lastSignalSentRef.current = now;

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(10);
      }

      const payload: HostControlSignal = {
        targetHostId,
        senderId: myProfile.id,
        senderAvatarUrl: myProfile.avatar_url || "",
        action,
        sentAt: now,
      };

      await channelRef.current.send({
        type: "broadcast",
        event: "host_control_signal",
        payload,
      });
    },
    [myProfile]
  );

  return {
    channel: channelRef.current,
    connected,
    friendsOnline,
    incomingSignal,
    publishMyPresence,
    sendSignalToHost,
  };
}
