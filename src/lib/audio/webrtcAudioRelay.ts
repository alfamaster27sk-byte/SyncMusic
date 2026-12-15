import type { RealtimeChannel } from "@supabase/supabase-js";
import type { AudioRelayMode, ServiceType, TrackPayload } from "@/types/syncmusic";

const FREE_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

const NAT_TIMEOUT_MS = 4000;

export function buildStreamingDeepLink(
  service: ServiceType,
  title: string,
  artist: string
): { appUrl: string; webUrl: string } {
  const q = encodeURIComponent(`${artist} ${title}`.trim());
  switch (service) {
    case "yandex":
      return {
        appUrl: `yandexmusic://search?text=${q}`,
        webUrl: `https://music.yandex.ru/search?text=${q}`,
      };
    case "vk":
      return {
        appUrl: `vk://vk.com/audio?q=${q}`,
        webUrl: `https://vk.com/audio?q=${q}`,
      };
    case "spotify":
      return {
        appUrl: `spotify:search:${q}`,
        webUrl: `https://open.spotify.com/search/${q}`,
      };
    case "apple":
      return {
        appUrl: `music://music.apple.com/search?term=${q}`,
        webUrl: `https://music.apple.com/search?term=${q}`,
      };
  }
}

export class ListenerAudioRelay {
  private pc: RTCPeerConnection | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private audioCtx: AudioContext | null = null;
  private natTimer: ReturnType<typeof setTimeout> | null = null;
  private onModeChange?: (mode: AudioRelayMode) => void;

  constructor(
    private channel: RealtimeChannel | null,
    private hostId: string,
    private myId: string,
    onModeChange?: (mode: AudioRelayMode) => void
  ) {
    this.onModeChange = onModeChange;
  }

  public unlockAudioForIOS(): void {
    if (typeof window === "undefined") return;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.audioCtx = new Ctx();
    }
    if (this.audioCtx?.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    if (!this.audioEl) {
      const el = document.createElement("audio");
      el.autoplay = true;
      el.setAttribute("playsinline", "true");
      this.audioEl = el;
    }
  }

  public async connect(): Promise<void> {
    this.unlockAudioForIOS();
    if (!this.channel || typeof RTCPeerConnection === "undefined") {
      this.onModeChange?.("fallback");
      return;
    }

    this.onModeChange?.("connecting");
    this.pc = new RTCPeerConnection({ iceServers: FREE_ICE_SERVERS });

    this.natTimer = setTimeout(() => {
      if (this.pc && this.pc.iceConnectionState !== "connected" && this.pc.iceConnectionState !== "completed") {
        this.onModeChange?.("fallback");
      }
    }, NAT_TIMEOUT_MS);

    this.pc.ontrack = (event) => {
      if (this.natTimer) clearTimeout(this.natTimer);
      if (this.audioEl && event.streams[0]) {
        this.audioEl.srcObject = event.streams[0];
        this.audioEl.play().catch(() => {});
      }
      this.onModeChange?.("webrtc");
    };

    this.pc.oniceconnectionstatechange = () => {
      const state = this.pc?.iceConnectionState;
      if (state === "connected" || state === "completed") {
        if (this.natTimer) clearTimeout(this.natTimer);
        this.onModeChange?.("webrtc");
      } else if (state === "failed" || state === "disconnected") {
        this.onModeChange?.("fallback");
      }
    };

    this.pc.onicecandidate = (e) => {
      if (e.candidate && this.channel) {
        this.channel.send({
          type: "broadcast",
          event: "webrtc_ice",
          payload: { to: this.hostId, from: this.myId, candidate: e.candidate },
        });
      }
    };

    this.channel.on("broadcast", { event: "webrtc_offer" }, async ({ payload }) => {
      if (!this.pc || payload?.to !== this.myId || payload?.from !== this.hostId) return;
      try {
        await this.pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        await this.channel?.send({
          type: "broadcast",
          event: "webrtc_answer",
          payload: { to: this.hostId, from: this.myId, sdp: answer },
        });
      } catch {
        this.onModeChange?.("fallback");
      }
    });

    this.channel.on("broadcast", { event: "webrtc_ice" }, async ({ payload }) => {
      if (!this.pc || payload?.to !== this.myId || payload?.from !== this.hostId) return;
      if (payload.candidate) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {}
      }
    });

    await this.channel.send({
      type: "broadcast",
      event: "webrtc_request_offer",
      payload: { to: this.hostId, from: this.myId },
    });
  }

  public updateLockscreenMetadata(track: TrackPayload, currentPositionMs: number): void {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      artwork: track.coverUrl
        ? [{ src: track.coverUrl, sizes: "512x512", type: "image/png" }]
        : [],
    });
    navigator.mediaSession.playbackState = track.isPlaying ? "playing" : "paused";
    if (typeof navigator.mediaSession.setPositionState === "function" && track.durationMs > 0) {
      try {
        navigator.mediaSession.setPositionState({
          duration: track.durationMs / 1000,
          playbackRate: track.isPlaying ? 1 : 0,
          position: Math.min(track.durationMs, Math.max(0, currentPositionMs)) / 1000,
        });
      } catch {}
    }
  }

  public setLocalVolume(pct: number): void {
    if (this.audioEl) {
      this.audioEl.volume = Math.min(1, Math.max(0, pct / 100));
    }
  }

  public close(): void {
    if (this.natTimer) clearTimeout(this.natTimer);
    this.pc?.close();
    this.pc = null;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.srcObject = null;
    }
    this.onModeChange?.("idle");
  }
}
