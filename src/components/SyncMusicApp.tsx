"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Pause,
  SkipForward,
  Volume2,
  UserPlus,
  Check,
  X,
  Settings2,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/client";
import {
  fetchFriendships,
  fetchMyProfile,
  findUserByExactUsername,
  sendFriendRequest,
} from "@/lib/profile/profileActions";
import { computeLivePositionMs, useMusicSyncRoom } from "@/hooks/useMusicSyncRoom";
import { buildStreamingDeepLink, ListenerAudioRelay } from "@/lib/audio/webrtcAudioRelay";
import {
  DeviceSticker,
  formatTimeMs,
  getAdaptiveNicknameClass,
  SERVICE_THEMES,
} from "@/lib/ui/serviceThemes";
import { createDemoFriends, type StreamCardModel } from "@/lib/demo/demoFriends";
import { AmbientCoverBackground } from "@/components/AmbientCoverBackground";
import { ColorOSFluidCard } from "@/components/ColorOSFluidCard";
import { YandexCometSlider, type CometSliderHandle } from "@/components/YandexCometSlider";
import { GlassSetupWizard } from "@/components/GlassSetupWizard";
import { AuthGlassScreen } from "@/components/AuthGlassScreen";
import { ProfileSettingsSheet } from "@/components/ProfileSettingsSheet";
import type { AudioRelayMode, FriendshipRecord, UserProfile } from "@/types/syncmusic";

export function SyncMusicApp() {
  const [configured, setConfigured] = useState(true);
  const [showWizard, setShowWizard] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [myProfile, setMyProfile] = useState<UserProfile | null>(null);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [demoMode, setDemoMode] = useState(false);

  const [demoFriends] = useState<StreamCardModel[]>(() => createDemoFriends());
  const [activeId, setActiveId] = useState<string>("demo-1");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchedUser, setSearchedUser] = useState<UserProfile | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mySettingsOpen, setMySettingsOpen] = useState(false);
  const [sentAction, setSentAction] = useState<"pause_req" | "next_req" | null>(null);
  const [friendReqSent, setFriendReqSent] = useState<Record<string, boolean>>({});
  const [relayMode, setRelayMode] = useState<AudioRelayMode>("idle");

  const progressSliderRef = useRef<CometSliderHandle>(null);
  const relayRef = useRef<ListenerAudioRelay | null>(null);

  const loadSession = useCallback(async () => {
    const ok = isSupabaseConfigured();
    setConfigured(ok);
    if (!ok) {
      setShowWizard(true);
      setAuthChecked(true);
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setAuthChecked(true);
      return;
    }

    const { data } = await supabase.auth.getUser();
    if (data.user) {
      const prof = await fetchMyProfile(data.user.id);
      setMyProfile(prof);
      if (prof) {
        const fr = await fetchFriendships(prof.id);
        setFriendships(fr);
      }
    } else {
      setMyProfile(null);
      setFriendships([]);
    }
    setAuthChecked(true);
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const { channel, friendsOnline, incomingSignal, sendSignalToHost } =
    useMusicSyncRoom(myProfile);

  // Convert live Presence entries into unified StreamCardModel
  const liveFriends = useMemo<StreamCardModel[]>(() => {
    const entries = Object.values(friendsOnline).filter((u) => u.track !== null);
    const friendSet = new Set(
      friendships
        .filter((f) => f.status === "accepted")
        .map((f) => (f.user_id === myProfile?.id ? f.friend_id : f.user_id))
    );

    return entries.map((u) => {
      const listenerAvatars = Object.values(friendsOnline)
        .filter((other) => other.listeningToHostId === u.userId)
        .map((other) => other.avatarUrl)
        .filter(Boolean);

      return {
        userId: u.userId,
        username: u.username,
        nickname: u.nickname,
        bio: "",
        avatarUrl: u.avatarUrl || "/icons/icon-192.png",
        service: u.service,
        device: u.device,
        isFriend: friendSet.has(u.userId) || u.userId === myProfile?.id,
        isDemo: false,
        audioRelayReady: u.audioRelayReady,
        listeners: listenerAvatars,
        track: {
          title: u.track!.title,
          artist: u.track!.artist,
          coverUrl: u.track!.coverUrl || "/demo/cover-1.png",
          positionMs: u.track!.positionMs,
          durationMs: Math.max(1000, u.track!.durationMs),
          isPlaying: u.track!.isPlaying,
          receivedAtMonoMs: u.receivedAtMonoMs,
        },
      };
    });
  }, [friendsOnline, friendships, myProfile?.id]);

  // Seamless auto-switch from Demo to Live when a real friend appears
  const hasRealOnline = liveFriends.length > 0;
  const effectiveDemo = !hasRealOnline && (demoMode || !myProfile);
  const feed = hasRealOnline ? liveFriends : demoFriends;

  const current = useMemo(
    () => feed.find((f) => f.userId === activeId) || feed[0],
    [feed, activeId]
  );

  useEffect(() => {
    if (current && current.userId !== activeId) {
      setActiveId(current.userId);
    }
  }, [current, activeId]);

  const theme = SERVICE_THEMES[current.service];

  // Zero-React-Rerender 60/120FPS live progress clock-skew compensated ticker
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const posMs = computeLivePositionMs({
        userId: current.userId,
        username: current.username,
        nickname: current.nickname,
        avatarUrl: current.avatarUrl,
        service: current.service,
        device: current.device,
        listeningToHostId: null,
        audioRelayReady: current.audioRelayReady,
        receivedAtMonoMs: current.track.receivedAtMonoMs,
        track: {
          ...current.track,
          capturedAtMonoMs: current.track.receivedAtMonoMs,
        },
      });
      const pct = (posMs / current.track.durationMs) * 100;
      progressSliderRef.current?.setProgressDirect(pct, formatTimeMs(posMs));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [current]);

  // Telegram-style 100% Exact Match search
  useEffect(() => {
    const clean = searchQuery.trim().replace(/^@/, "").toLowerCase();
    if (clean.length < 3) {
      setSearchedUser(null);
      return;
    }

    if (effectiveDemo) {
      const found = demoFriends.find((d) => d.username.toLowerCase() === clean);
      setSearchedUser(
        found
          ? {
              id: found.userId,
              username: found.username,
              nickname: found.nickname,
              avatar_url: found.avatarUrl,
              bio: found.bio,
              hide_from_search: false,
            }
          : null
      );
      return;
    }

    const timer = setTimeout(async () => {
      const res = await findUserByExactUsername(clean);
      setSearchedUser(res);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, effectiveDemo, demoFriends]);

  const handleSelectHead = (friend: StreamCardModel) => {
    setActiveId(friend.userId);
    setProfileOpen(false);

    relayRef.current?.close();
    relayRef.current = null;

    if (!friend.isDemo && myProfile && friend.userId !== myProfile.id) {
      const relay = new ListenerAudioRelay(
        channel,
        friend.userId,
        myProfile.id,
        setRelayMode
      );
      relay.unlockAudioForIOS();
      relay.updateLockscreenMetadata(
        { ...friend.track, capturedAtMonoMs: friend.track.receivedAtMonoMs },
        friend.track.positionMs
      );
      relay.connect();
      relayRef.current = relay;
    } else {
      setRelayMode("idle");
    }
  };

  useEffect(() => {
    return () => {
      relayRef.current?.close();
    };
  }, []);

  const handleSignal = async (action: "pause_req" | "next_req") => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }
    setSentAction(action);
    setTimeout(() => setSentAction(null), 2400);

    if (!current.isDemo && myProfile) {
      await sendSignalToHost(current.userId, action);
    }
  };

  const activeBadge = incomingSignal
    ? {
        avatar: incomingSignal.senderAvatarUrl || "/icons/icon-192.png",
        action: incomingSignal.action,
      }
    : sentAction
      ? {
          avatar: myProfile?.avatar_url || "/icons/icon-192.png",
          action: sentAction,
        }
      : null;

  const deepLink = buildStreamingDeepLink(
    current.service,
    current.track.title,
    current.track.artist
  );

  const pendingCount = friendships.filter(
    (f) => myProfile && f.friend_id === myProfile.id && f.status === "pending"
  ).length;

  return (
    <main
      className={`min-h-dvh w-full flex flex-col items-center justify-center px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-[calc(env(safe-area-inset-bottom)+16px)] ${theme.fontFamilyClass}`}
    >
      <AmbientCoverBackground
        coverUrl={current.track.coverUrl}
        serviceFallbackGradient={theme.ambientBg}
      />

      {showWizard ? (
        <GlassSetupWizard
          onComplete={() => {
            setShowWizard(false);
            loadSession();
          }}
          onSkipToDemo={() => {
            setShowWizard(false);
            setDemoMode(true);
          }}
        />
      ) : authChecked && configured && !myProfile && !demoMode ? (
        <AuthGlassScreen
          onAuthenticated={loadSession}
          onEnterDemo={() => setDemoMode(true)}
          onOpenSetup={() => setShowWizard(true)}
        />
      ) : (
        <ColorOSFluidCard contourGlow={theme.contourGlow}>
          {/* Верхний ряд голов (фиксированная ширина 62px) + кнопки профиля и лупы */}
          <div className="flex items-start justify-between gap-2 mb-5">
            <div className="flex items-start gap-2 overflow-x-auto no-scrollbar py-1">
              {feed.map((friend) => {
                const selected = friend.userId === current.userId;
                return (
                  <button
                    key={friend.userId}
                    onClick={() => handleSelectHead(friend)}
                    className="w-[62px] shrink-0 flex flex-col items-center focus:outline-none"
                  >
                    <div
                      className={`w-[52px] h-[52px] rounded-full p-[2px] transition-transform duration-300 ${
                        selected
                          ? `scale-105 bg-white ${theme.ringGlow}`
                          : "opacity-60 hover:opacity-90 bg-white/15"
                      }`}
                    >
                      <img
                        src={friend.avatarUrl}
                        alt=""
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <span
                      className={`mt-1.5 w-full text-center font-medium leading-none truncate ${getAdaptiveNicknameClass(
                        friend.nickname
                      )} ${selected ? "text-white" : "text-white/50"}`}
                    >
                      {friend.nickname}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 mt-1 shrink-0">
              <button
                onClick={() => setMySettingsOpen(true)}
                className="relative w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.07] border border-white/[0.15] hover:bg-white/[0.13] active:scale-95 transition"
                aria-label="Мой профиль"
              >
                <Settings2 className="w-4 h-4 text-white/85" />
                {pendingCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 text-[10px] font-bold flex items-center justify-center">
                    {pendingCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  setSearchOpen((v) => !v);
                  setSearchQuery("");
                }}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.08] border border-white/[0.16] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] hover:bg-white/[0.14] active:scale-95 transition"
                aria-label="Поиск по username"
              >
                {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Приватный поиск 100% Exact Match под круглой лупой */}
          <AnimatePresence>
            {searchOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-4 overflow-hidden"
              >
                <div className="rounded-2xl p-3 bg-white/[0.08] backdrop-blur-3xl border border-white/[0.15]">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Точный @username..."
                    autoFocus
                    className="w-full bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
                  />
                  {searchedUser && (
                    <div
                      onClick={() => {
                        const match = feed.find((f) => f.userId === searchedUser.id);
                        if (match) setActiveId(match.userId);
                        setProfileOpen(true);
                        setSearchOpen(false);
                      }}
                      className="mt-2.5 pt-2.5 border-t border-white/10 flex items-center justify-between p-1.5 rounded-xl hover:bg-white/10 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={searchedUser.avatar_url || "/icons/icon-192.png"}
                          alt=""
                          className="w-8 h-8 rounded-full object-cover"
                        />
                        <div>
                          <p className="text-xs font-semibold">{searchedUser.nickname}</p>
                          <p className="text-[11px] text-white/45">@{searchedUser.username}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Имя друга + ТОЛЬКО Ч/Б стикер устройства (никаких текстовых статусов) */}
          <div className="flex items-center justify-between gap-2 mb-4">
            <button
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.11] active:scale-95 transition"
            >
              <span className="text-xs font-semibold text-white/95">{current.nickname}</span>
              <DeviceSticker type={current.device} />
            </button>

            <div className="flex items-center gap-1.5">
              {!hasRealOnline && (
                <button
                  onClick={() => setDemoMode((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/[0.07] border border-white/[0.12] text-[10px] font-medium text-white/75 active:scale-95 transition"
                >
                  <Sparkles className="w-3 h-3 text-amber-300" />
                  Демо-эфир
                </button>
              )}
              {(relayMode === "fallback" || current.isDemo) && (
                <a
                  href={deepLink.appUrl}
                  onClick={(e) => {
                    setTimeout(() => {
                      window.open(deepLink.webUrl, "_blank", "noopener,noreferrer");
                    }, 600);
                    e.stopPropagation();
                  }}
                  className="w-7 h-7 rounded-full bg-white/[0.08] border border-white/[0.14] flex items-center justify-center active:scale-95 transition"
                  aria-label="Открыть трек"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-white/80" />
                </a>
              )}
            </div>
          </div>

          {/* Обложка + круглые аватарки слушателей БЕЗ ников + микро-бейдж ⏸ / ⏭ БЕЗ текста */}
          <motion.div
            key={current.track.coverUrl}
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 280, damping: 24 }}
            className={`relative aspect-square w-full mb-5 overflow-hidden ${theme.coverRadius} shadow-[0_24px_60px_rgba(0,0,0,0.65)] border border-white/[0.12]`}
          >
            <img
              src={current.track.coverUrl}
              alt=""
              className="w-full h-full object-cover"
            />

            {current.listeners.length > 0 && (
              <div className="absolute bottom-3.5 left-3.5 flex -space-x-2 p-1 rounded-full bg-black/45 backdrop-blur-xl border border-white/15">
                {current.listeners.slice(0, 5).map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt=""
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-black/60"
                  />
                ))}
              </div>
            )}

            <AnimatePresence>
              {activeBadge && (
                <motion.div
                  initial={{ scale: 0.35, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 360, damping: 20 }}
                  className="absolute bottom-3.5 right-3.5"
                >
                  <div className="relative w-11 h-11 rounded-full p-0.5 bg-white/25 backdrop-blur-2xl shadow-xl">
                    <img
                      src={activeBadge.avatar}
                      alt=""
                      className="w-full h-full rounded-full object-cover"
                    />
                    <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-black/85 border border-white/30 flex items-center justify-center">
                      {activeBadge.action === "pause_req" ? (
                        <Pause className="w-2.5 h-2.5 fill-white" />
                      ) : (
                        <SkipForward className="w-2.5 h-2.5 fill-white" />
                      )}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Типографика стриминга друга */}
          <div className="mb-3">
            <h1 className={`truncate ${theme.titleClass}`}>{current.track.title}</h1>
            <p className={`mt-0.5 truncate ${theme.artistClass}`}>{current.track.artist}</p>
          </div>

          {/* 120 FPS Полоса-Комета прогресса (readOnly для слушателей — власть у ведущего) */}
          <div className="mb-5">
            <YandexCometSlider
              ref={progressSliderRef}
              initialValue={(current.track.positionMs / current.track.durationMs) * 100}
              gradientColors={theme.cometGradient}
              glowColor={theme.cometGlow}
              leftLabel={formatTimeMs(current.track.positionMs)}
              rightLabel={formatTimeMs(current.track.durationMs)}
              readOnly={current.userId !== myProfile?.id}
            />
          </div>

          {/* Кнопки запроса паузы ⏸ и скипа ⏭ ведущему */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <button
              onClick={() => handleSignal("pause_req")}
              aria-label="Попросить паузу"
              className={`py-3.5 rounded-2xl flex items-center justify-center border backdrop-blur-2xl active:scale-95 transition ${theme.glassBtn} shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-white/[0.12]`}
            >
              <Pause className="w-4 h-4 fill-white" />
            </button>
            <button
              onClick={() => handleSignal("next_req")}
              aria-label="Попросить следующий трек"
              className={`py-3.5 rounded-2xl flex items-center justify-center border backdrop-blur-2xl active:scale-95 transition ${theme.glassBtn} shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-white/[0.12]`}
            >
              <SkipForward className="w-4 h-4 fill-white" />
            </button>
          </div>

          {/* 120 FPS Полоса-Комета локальной громкости */}
          <YandexCometSlider
            initialValue={78}
            onChange={(pct) => relayRef.current?.setLocalVolume(pct)}
            gradientColors={theme.cometGradient}
            glowColor={theme.cometGlow}
            icon={<Volume2 className="w-4 h-4 text-white" />}
          />

          {/* Скрытая стеклянная шторка профиля друга */}
          <AnimatePresence>
            {profileOpen && (
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 340, damping: 28, mass: 0.7 }}
                className="absolute inset-x-0 bottom-0 z-30 rounded-t-[34px] p-6 bg-[#0d0d12]/95 backdrop-blur-3xl border-t border-white/20"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={searchedUser?.avatar_url || current.avatarUrl}
                      alt=""
                      className="w-14 h-14 rounded-full object-cover border border-white/20"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold">
                          {searchedUser?.nickname || current.nickname}
                        </h3>
                        <DeviceSticker type={current.device} />
                      </div>
                      <p className="text-xs text-white/45">
                        @{searchedUser?.username || current.username}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      setSearchedUser(null);
                    }}
                    className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {(searchedUser?.bio || current.bio) && (
                  <p className="text-xs text-white/70 mb-5">
                    {searchedUser?.bio || current.bio}
                  </p>
                )}

                {(!current.isFriend || searchedUser) && (
                  <button
                    onClick={async () => {
                      const targetId = searchedUser?.id || current.userId;
                      setFriendReqSent((p) => ({ ...p, [targetId]: true }));
                      if (myProfile && !current.isDemo) {
                        try {
                          await sendFriendRequest(myProfile.id, targetId);
                          const fr = await fetchFriendships(myProfile.id);
                          setFriendships(fr);
                        } catch {}
                      }
                    }}
                    className="w-full py-3 rounded-2xl bg-white text-black font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98] transition"
                  >
                    {friendReqSent[searchedUser?.id || current.userId] ? (
                      <>
                        <Check className="w-4 h-4" /> Запрос отправлен
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4" /> Отправить запрос в друзья
                      </>
                    )}
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Шторка редактирования профиля и заявок */}
          <AnimatePresence>
            {mySettingsOpen && (
              <ProfileSettingsSheet
                profile={myProfile}
                friendships={friendships}
                onClose={() => setMySettingsOpen(false)}
                onProfileUpdated={(p) => setMyProfile(p)}
                onFriendshipsChanged={async () => {
                  if (myProfile) setFriendships(await fetchFriendships(myProfile.id));
                }}
                onSignedOut={() => {
                  setMyProfile(null);
                  setMySettingsOpen(false);
                  setDemoMode(false);
                }}
                onOpenSetup={() => {
                  setMySettingsOpen(false);
                  setShowWizard(true);
                }}
              />
            )}
          </AnimatePresence>
        </ColorOSFluidCard>
      )}
    </main>
  );
}
