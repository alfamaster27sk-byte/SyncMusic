"use client";

import React, { useRef, useState, useEffect, useCallback, useImperativeHandle, forwardRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

export interface CometSliderHandle {
  setProgressDirect: (pct: number, leftText?: string) => void;
}

interface YandexCometSliderProps {
  initialValue: number;
  onChange?: (pct: number) => void;
  onCommit?: (pct: number) => void;
  gradientColors: string;
  glowColor: string;
  leftLabel?: string;
  rightLabel?: string;
  icon?: React.ReactNode;
  readOnly?: boolean;
}

export const YandexCometSlider = forwardRef<CometSliderHandle, YandexCometSliderProps>(
  function YandexCometSlider(
    {
      initialValue,
      onChange,
      onCommit,
      gradientColors,
      glowColor,
      leftLabel,
      rightLabel,
      icon,
      readOnly = false,
    },
    ref
  ) {
    const trackRef = useRef<HTMLDivElement>(null);
    const fillRef = useRef<HTMLDivElement>(null);
    const cometTipRef = useRef<HTMLDivElement>(null);
    const leftLabelRef = useRef<HTMLSpanElement>(null);
    const activeRef = useRef(false);
    const lastHapticZoneRef = useRef<number>(-1);
    const [active, setActive] = useState(false);

    const overscrollX = useMotionValue(0);
    const springOverscroll = useSpring(overscrollX, {
      stiffness: 420,
      damping: 28,
      mass: 0.6,
    });
    const stretchScaleX = useTransform(springOverscroll, [-40, 0, 40], [1.045, 1, 1.045]);
    const squashScaleY = useTransform(springOverscroll, [-40, 0, 40], [0.84, 1, 0.84]);

    const applyVisual = useCallback((pct: number, leftText?: string) => {
      const clamped = Math.min(100, Math.max(0, pct));
      if (fillRef.current) fillRef.current.style.width = `${clamped}%`;
      if (cometTipRef.current) cometTipRef.current.style.left = `${clamped}%`;
      if (leftText !== undefined && leftLabelRef.current) {
        leftLabelRef.current.textContent = leftText;
      }
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        setProgressDirect: (pct: number, leftText?: string) => {
          if (!activeRef.current) applyVisual(pct, leftText);
        },
      }),
      [applyVisual]
    );

    useEffect(() => {
      if (!activeRef.current) applyVisual(initialValue, leftLabel);
    }, [initialValue, leftLabel, applyVisual]);

    const maybeHaptic = (pct: number) => {
      const zone = pct <= 0.5 ? 0 : pct >= 99.5 ? 2 : Math.abs(pct - 50) < 1.2 ? 1 : -1;
      if (zone !== -1 && zone !== lastHapticZoneRef.current) {
        lastHapticZoneRef.current = zone;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate(8);
        }
      } else if (zone === -1) {
        lastHapticZoneRef.current = -1;
      }
    };

    const updateFromPointer = (clientX: number, commit = false) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rawRatio = (clientX - rect.left) / rect.width;

      if (rawRatio < 0) overscrollX.set(Math.max(-42, rawRatio * 65));
      else if (rawRatio > 1) overscrollX.set(Math.min(42, (rawRatio - 1) * 65));
      else overscrollX.set(0);

      const clampedPct = Math.min(100, Math.max(0, rawRatio * 100));
      applyVisual(clampedPct);
      maybeHaptic(clampedPct);
      if (onChange) onChange(clampedPct);
      if (commit && onCommit) onCommit(Math.round(clampedPct));
    };

    return (
      <div className="w-full select-none touch-none">
        <motion.div
          style={{ x: springOverscroll, scaleX: stretchScaleX, scaleY: squashScaleY }}
          className="flex items-center gap-3"
        >
          {icon && (
            <motion.div
              animate={{ scale: active ? 1.16 : 1, opacity: active ? 1 : 0.65 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
              className="shrink-0"
            >
              {icon}
            </motion.div>
          )}
          {leftLabel !== undefined && (
            <span
              ref={leftLabelRef}
              className="text-[11px] font-medium text-white/55 tabular-nums w-9 shrink-0"
            >
              {leftLabel}
            </span>
          )}
          <div
            ref={trackRef}
            onPointerDown={(e) => {
              if (readOnly) return;
              e.stopPropagation();
              activeRef.current = true;
              setActive(true);
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromPointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!activeRef.current || readOnly) return;
              updateFromPointer(e.clientX);
            }}
            onPointerUp={(e) => {
              if (!activeRef.current || readOnly) return;
              activeRef.current = false;
              setActive(false);
              overscrollX.set(0);
              updateFromPointer(e.clientX, true);
            }}
            onPointerCancel={() => {
              activeRef.current = false;
              setActive(false);
              overscrollX.set(0);
            }}
            className={`relative flex-1 h-8 flex items-center ${readOnly ? "cursor-default" : "cursor-pointer"}`}
          >
            <div
              className={`relative w-full rounded-full bg-white/[0.13] transition-[height] duration-200 ${
                active ? "h-[7px]" : "h-[4.5px]"
              }`}
            >
              <div
                ref={fillRef}
                style={{
                  width: `${Math.min(100, Math.max(0, initialValue))}%`,
                  background: gradientColors,
                  boxShadow: active ? `0 0 18px ${glowColor}` : `0 0 8px ${glowColor}`,
                }}
                className="h-full rounded-full will-change-[width]"
              />
              <div
                ref={cometTipRef}
                style={{
                  left: `${Math.min(100, Math.max(0, initialValue))}%`,
                  boxShadow: active
                    ? `0 0 22px 7px #FFFFFF, 0 0 36px 12px ${glowColor}`
                    : `0 0 12px 3px rgba(255,255,255,0.92), 0 0 20px 6px ${glowColor}`,
                }}
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-white transition-all duration-150 will-change-[left] ${
                  active ? "w-3.5 h-3.5 scale-110" : "w-2 h-1.5"
                }`}
              />
            </div>
          </div>
          {rightLabel !== undefined && (
            <span className="text-[11px] font-medium text-white/45 tabular-nums w-9 text-right shrink-0">
              {rightLabel}
            </span>
          )}
        </motion.div>
      </div>
    );
  }
);
