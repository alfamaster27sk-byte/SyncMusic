"use client";

import React, { useState } from "react";
import { Mail, Sparkles } from "lucide-react";
import {
  loginWithGoogle,
  sendEmailOtpCode,
  verifyEmailOtpCode,
} from "@/lib/supabase/authActions";

export function AuthGlassScreen({
  onAuthenticated,
  onEnterDemo,
  onOpenSetup,
}: {
  onAuthenticated: () => void;
  onEnterDemo: () => void;
  onOpenSetup: () => void;
}) {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const handleGoogle = async () => {
    setLoading(true);
    setMessage("");
    try {
      const { error } = await loginWithGoogle();
      if (error) setMessage(error.message);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Ошибка входа Google");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!email.includes("@")) {
      setMessage("Введите корректный email");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const { error } = await sendEmailOtpCode(email);
      if (error) setMessage(error.message);
      else {
        setStep("otp");
        setMessage("6-значный код отправлен на почту");
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Ошибка отправки кода");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length < 6) {
      setMessage("Введите 6-значный код");
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const { error } = await verifyEmailOtpCode(email, otp);
      if (error) setMessage(error.message);
      else onAuthenticated();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Неверный код");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[396px] rounded-[36px] p-6 bg-[#121216]/80 backdrop-blur-3xl border border-white/[0.16] shadow-[0_32px_90px_rgba(0,0,0,0.85),inset_0_1px_0.5px_rgba(255,255,255,0.28)]">
      <div className="flex flex-col items-center text-center mb-6">
        <img
          src="/icons/icon-192.png"
          alt="SyncMusic"
          className="w-16 h-16 rounded-[20px] object-cover border border-white/15 shadow-lg mb-3"
        />
        <h1 className="text-xl font-extrabold tracking-tight">SyncMusic</h1>
      </div>

      <button
        onClick={handleGoogle}
        disabled={loading}
        className="w-full py-3.5 rounded-2xl bg-white text-black font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition mb-4 disabled:opacity-60"
      >
        Войти через Google
      </button>

      <div className="space-y-2.5 mb-4">
        {step === "email" ? (
          <>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Почта для входа по коду"
              className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none"
            />
            <button
              onClick={handleSendOtp}
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-white/[0.09] border border-white/15 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <Mail className="w-3.5 h-3.5" />
              Получить 6-значный код
            </button>
          </>
        ) : (
          <>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="Код из письма (6 цифр)"
              className="w-full rounded-2xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-center tracking-[0.35em] font-mono text-sm text-white placeholder:tracking-normal placeholder:text-xs focus:outline-none"
            />
            <button
              onClick={handleVerifyOtp}
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-white text-black text-xs font-semibold active:scale-[0.98] transition"
            >
              Подтвердить код
            </button>
          </>
        )}
      </div>

      {message && <p className="text-center text-xs text-amber-300/90 mb-3">{message}</p>}

      <div className="flex items-center justify-between pt-2 border-t border-white/10">
        <button
          onClick={onEnterDemo}
          className="text-[11px] text-white/65 hover:text-white flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          Демо-эфир
        </button>
        <button
          onClick={onOpenSetup}
          className="text-[11px] text-white/45 hover:text-white/80"
        >
          Ключи Supabase
        </button>
      </div>
    </div>
  );
}
