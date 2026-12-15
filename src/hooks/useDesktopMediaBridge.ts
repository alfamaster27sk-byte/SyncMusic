"use client";

import { useEffect } from "react";
import type { DeviceType, ServiceType, TrackPayload } from "@/types/syncmusic";

interface DesktopNowPlayingEvent {
  title: string;
  artist: string;
  positionMs: number;
  durationMs: number;
  isPlaying: boolean;
  service: ServiceType;
  device: DeviceType;
  capturedAtMonoMs: number;
}

export function useDesktopMediaBridge(
  onTrackUpdate: (update: {
    service: ServiceType;
    device: DeviceType;
    track: TrackPayload;
  }) => void
) {
  useEffect(() => {
    const win = window as unknown as {
      __TAURI__?: {
        event?: {
          listen: (
            event: string,
            cb: (ev: { payload: DesktopNowPlayingEvent }) => void
          ) => Promise<() => void>;
        };
      };
    };

    const listen = win.__TAURI__?.event?.listen;
    if (!listen) return;

    let unlisten: (() => void) | undefined;
    listen("syncmusic://now-playing", ({ payload }) => {
      onTrackUpdate({
        service: payload.service,
        device: payload.device,
        track: {
          title: payload.title,
          artist: payload.artist,
          coverUrl: "",
          positionMs: payload.positionMs,
          durationMs: payload.durationMs,
          isPlaying: payload.isPlaying,
          capturedAtMonoMs: payload.capturedAtMonoMs,
        },
      });
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [onTrackUpdate]);
}
