import React from "react";
import type { DeviceType, ServiceType } from "@/types/syncmusic";

export interface ServiceThemeSpec {
  ambientBg: string;
  contourGlow: string;
  ringGlow: string;
  cometGradient: string;
  cometGlow: string;
  coverRadius: string;
  titleClass: string;
  artistClass: string;
  glassBtn: string;
  accentHex: string;
  fontFamilyClass: string;
}

export const SERVICE_THEMES: Record<ServiceType, ServiceThemeSpec> = {
  yandex: {
    ambientBg:
      "radial-gradient(circle at 50% 16%, rgba(255, 196, 0, 0.34), rgba(255, 102, 0, 0.14) 46%, #070709 84%)",
    contourGlow: "rgba(255, 174, 52, 0.38)",
    ringGlow: "shadow-[0_0_24px_rgba(255,204,0,0.55)]",
    cometGradient: "linear-gradient(90deg, #FF7A00 0%, #FFC72C 74%, #FFFFFF 100%)",
    cometGlow: "rgba(255, 196, 54, 0.85)",
    coverRadius: "rounded-[24px]",
    titleClass: "text-[23px] font-extrabold tracking-[-0.035em] leading-tight text-white",
    artistClass: "text-[15px] font-medium tracking-[-0.01em] text-[#FFD24C]/90",
    glassBtn: "bg-white/[0.07] border-white/[0.13]",
    accentHex: "#FFCC00",
    fontFamilyClass: "font-[var(--font-yandex)]",
  },
  apple: {
    ambientBg:
      "radial-gradient(circle at 50% 18%, rgba(250, 36, 60, 0.38), rgba(155, 18, 62, 0.16) 50%, #080608 85%)",
    contourGlow: "rgba(250, 52, 84, 0.36)",
    ringGlow: "shadow-[0_0_26px_rgba(250,36,60,0.55)]",
    cometGradient: "linear-gradient(90deg, #FA243C 0%, #FF758C 76%, #FFFFFF 100%)",
    cometGlow: "rgba(255, 92, 122, 0.85)",
    coverRadius: "rounded-[18px]",
    titleClass: "text-[22px] font-semibold tracking-[-0.022em] leading-snug text-white",
    artistClass: "text-[15px] font-normal text-white/65",
    glassBtn: "bg-white/[0.08] border-white/[0.16]",
    accentHex: "#FA243C",
    fontFamilyClass: "font-sans",
  },
  vk: {
    ambientBg:
      "radial-gradient(circle at 50% 16%, rgba(114, 58, 255, 0.38), rgba(37, 99, 235, 0.17) 48%, #06070E 85%)",
    contourGlow: "rgba(124, 58, 237, 0.4)",
    ringGlow: "shadow-[0_0_26px_rgba(124,58,237,0.55)]",
    cometGradient: "linear-gradient(90deg, #3B82F6 0%, #8B5CF6 75%, #FFFFFF 100%)",
    cometGlow: "rgba(139, 92, 246, 0.85)",
    coverRadius: "rounded-[20px]",
    titleClass: "text-[21px] font-bold tracking-[-0.02em] leading-tight text-white",
    artistClass: "text-[14px] font-medium text-[#B49BFF]",
    glassBtn: "bg-[#17192B]/70 border-indigo-400/20",
    accentHex: "#7C3AED",
    fontFamilyClass: "font-sans",
  },
  spotify: {
    ambientBg:
      "radial-gradient(circle at 50% 15%, rgba(29, 185, 84, 0.32), rgba(14, 72, 36, 0.15) 48%, #060806 84%)",
    contourGlow: "rgba(30, 215, 96, 0.34)",
    ringGlow: "shadow-[0_0_24px_rgba(30,215,96,0.5)]",
    cometGradient: "linear-gradient(90deg, #159947 0%, #1ED760 76%, #FFFFFF 100%)",
    cometGlow: "rgba(30, 215, 96, 0.85)",
    coverRadius: "rounded-[10px]",
    titleClass: "text-[22px] font-bold tracking-[-0.03em] leading-tight text-white",
    artistClass: "text-[14px] font-normal text-white/65",
    glassBtn: "bg-neutral-900/75 border-white/[0.1]",
    accentHex: "#1ED760",
    fontFamilyClass: "font-[var(--font-spotify)]",
  },
};

export function DeviceSticker({ type }: { type: DeviceType }) {
  switch (type) {
    case "android":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white/85 shrink-0" aria-label="Android">
          <path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85-.29-.15-.65-.06-.83.22l-1.88 3.24a11.43 11.43 0 0 0-8.94 0L5.65 5.67c-.19-.28-.54-.37-.83-.22-.3.16-.42.54-.26.85l1.84 3.18C4.03 10.92 2.5 13.3 2.5 16h19c0-2.7-1.53-5.08-3.9-6.52zM7 13.5c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm10 0c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z" />
        </svg>
      );
    case "iphone":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white/85 shrink-0" aria-label="iPhone">
          <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.78-.96 2.84 1.04.08 2.08-.52 2.72-1.3z" />
        </svg>
      );
    case "macbook":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-white/85 shrink-0" aria-label="MacBook">
          <path d="M20 17c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v9c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v9H4V6z" />
        </svg>
      );
    case "windows":
      return (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-white/85 stroke-[2] shrink-0" aria-label="Windows">
          <rect x="3" y="4" width="18" height="12" rx="2" />
          <path d="M2 20h20" strokeLinecap="round" />
        </svg>
      );
  }
}

export function formatTimeMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getAdaptiveNicknameClass(name: string): string {
  if (name.length > 14) return "text-[9.5px] tracking-tighter";
  if (name.length > 9) return "text-[10.5px] tracking-tight";
  return "text-[12px]";
}
