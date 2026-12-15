"use client";

import React, { useEffect, useState } from "react";
import { FastAverageColor } from "fast-average-color";

function resolveProxyableUrl(url: string): string {
  if (!url) return "";
  if (url.startsWith("/") || url.startsWith("data:")) return url;
  if (url.startsWith("https://")) {
    return `/api/cover-proxy?url=${encodeURIComponent(url)}`;
  }
  return "";
}

export function AmbientCoverBackground({
  coverUrl,
  serviceFallbackGradient,
}: {
  coverUrl: string;
  serviceFallbackGradient: string;
}) {
  const [dominantHex, setDominantHex] = useState<string | null>(null);

  useEffect(() => {
    const src = resolveProxyableUrl(coverUrl);
    if (!src) {
      setDominantHex(null);
      return;
    }

    let cancelled = false;
    const fac = new FastAverageColor();
    fac
      .getColorAsync(src, { algorithm: "dominant", crossOrigin: "anonymous" })
      .then((color) => {
        if (!cancelled) setDominantHex(color.hex);
      })
      .catch(() => {
        if (!cancelled) setDominantHex(null);
      });

    return () => {
      cancelled = true;
      fac.destroy();
    };
  }, [coverUrl]);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060608]">
      <div
        style={{
          background: dominantHex
            ? `radial-gradient(circle at 50% 18%, ${dominantHex}55 0%, transparent 58%), ${serviceFallbackGradient}`
            : serviceFallbackGradient,
        }}
        className="absolute inset-0 transition-all duration-1000 ease-out"
      />
      <svg className="absolute inset-0 h-full w-full opacity-[0.032] mix-blend-overlay">
        <filter id="syncmusic-oled-noise">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#syncmusic-oled-noise)" />
      </svg>
    </div>
  );
}
