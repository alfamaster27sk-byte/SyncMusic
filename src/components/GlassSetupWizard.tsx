"use client";

import React, { useState } from "react";
import { Check, Copy, Sparkles } from "lucide-react";
import { getSupabaseConfig, saveLocalSupabaseConfig } from "@/lib/supabase/config";
import { resetClientCache } from "@/lib/supabase/client";

export function GlassSetupWizard({
  onComplete,
  onSkipToDemo,
}: {
  onComplete: () => void;
  onSkipToDemo: () => void;
}) {
  const existing = getSupabaseConfig();
  const [url, setUrl] = useState(existing.url);
  const [anonKey, setAnonKey] = useState(existing.anonKey);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const envSnippet = `NEXT_PUBLIC_SUPABASE_URL=${url.trim() || "https://your-project.supabase.co"}
NEXT_PUBLIC_SUPABASE_ANON_KEY=${anonKey.trim() || "your-anon-key"}`;

  const handleSave = () => {
    const cleanUrl = url.trim();
    const cleanKey = anonKey.trim();
    if (!cleanUrl.startsWith("https://") || cleanKey.length < 20) {
      setError("Укажите корректный Project URL (https://...) и Anon Key");
      return;
    }
    setError("");
    saveLocalSupabaseConfig(cleanUrl, cleanKey);
    resetClientCache();
    onComplete();
  };

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(envSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="w-full max-w-[396px] rounded-[36px] p-6 bg-[#121216]/85 backdrop-blur-3xl border border-white/[0.16] shadow-[0_32px_90px_rgba(0,0,0,0.85),inset_0_1px_0.5px_rgba(255,255,255,0.28)]">
      <div className="flex items-center gap-3 mb-5">
        <img
          src="/icons/icon-192.png"
          alt="SyncMusic"
          className="w-11 h-11 rounded-2xl object-cover border border-white/15"
        />
        <div>
          <h1 className="text-lg font-bold tracking-tight">Подключение Supabase</h1>
          <p className="text-xs text-white/50">Бесплатный Free Tier • 2 поля</p>
        </div>
      </div>

      <div className="space-y-3 mb-4">
        <div>
          <label className="block text-[11px] text-white/55 mb-1">Project URL</label>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://xxxxx.supabase.co"
            className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/35"
          />
        </div>
        <div>
          <label className="block text-[11px] text-white/55 mb-1">Anon / Publishable Key</label>
          <input
            value={anonKey}
            onChange={(e) => setAnonKey(e.target.value)}
            placeholder="eyJhbGciOi..."
            className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/35"
          />
        </div>
      </div>

      {error && <p className="text-xs text-rose-400 mb-3">{error}</p>}

      <button
        onClick={handleSave}
        className="w-full py-3 rounded-2xl bg-white text-black font-semibold text-xs active:scale-[0.98] transition mb-2.5"
      >
        Сохранить и подключить
      </button>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={handleCopyEnv}
          className="py-2.5 rounded-2xl bg-white/[0.07] border border-white/15 text-[11px] text-white/85 flex items-center justify-center gap-1.5 active:scale-95 transition"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Скопировано" : "Копировать .env"}
        </button>
        <button
          onClick={onSkipToDemo}
          className="py-2.5 rounded-2xl bg-white/[0.07] border border-white/15 text-[11px] text-white/85 flex items-center justify-center gap-1.5 active:scale-95 transition"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          Демо-эфир
        </button>
      </div>
    </div>
  );
}
