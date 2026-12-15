"use client";

import React, { useRef } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

export function ColorOSFluidCard({
  children,
  contourGlow,
  className = "",
}: {
  children: React.ReactNode;
  contourGlow: string;
  className?: string;
}) {
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const smoothX = useSpring(dragX, { stiffness: 340, damping: 26, mass: 0.7 });
  const smoothY = useSpring(dragY, { stiffness: 340, damping: 26, mass: 0.7 });

  const scaleY = useTransform(smoothY, [-90, 0, 90], [1.035, 1, 1.035]);
  const scaleX = useTransform(smoothY, [-90, 0, 90], [0.975, 1, 0.975]);
  const rotateX = useTransform(smoothY, [-90, 90], [3.5, -3.5]);
  const rotateY = useTransform(smoothX, [-90, 90], [-3.5, 3.5]);

  const startPos = useRef<{ x: number; y: number } | null>(null);
  const rubberBand = (delta: number, limit = 85) =>
    Math.sign(delta) * limit * (1 - Math.exp(-Math.abs(delta) / 180));

  return (
    <motion.div
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button, input, textarea, a, label")) return;
        startPos.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!startPos.current) return;
        dragX.set(rubberBand(e.clientX - startPos.current.x, 55));
        dragY.set(rubberBand(e.clientY - startPos.current.y, 75));
      }}
      onPointerUp={() => {
        startPos.current = null;
        dragX.set(0);
        dragY.set(0);
      }}
      onPointerLeave={() => {
        startPos.current = null;
        dragX.set(0);
        dragY.set(0);
      }}
      style={{
        x: smoothX,
        y: smoothY,
        scaleX,
        scaleY,
        rotateX,
        rotateY,
        transformPerspective: 1100,
        boxShadow: `0 32px 90px rgba(0,0,0,0.85), inset 0 1px 0.5px rgba(255,255,255,0.28), inset 0 -2px 14px ${contourGlow}`,
      }}
      className={`relative w-full max-w-[396px] rounded-[40px] p-6 overflow-hidden bg-[#121216]/75 backdrop-blur-3xl border border-white/[0.14] will-change-transform ${className}`}
    >
      {children}
    </motion.div>
  );
}
