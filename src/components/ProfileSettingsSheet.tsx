"use client";

import React, { useState, useRef } from "react";
import { motion } from "framer-motion";
import { Camera, Check, LogOut, Trash2, UserCheck, X } from "lucide-react";
import type { FriendshipRecord, UserProfile } from "@/types/syncmusic";
import {
  acceptFriendRequest,
  checkUsernameAvailable,
  removeFriendship,
  updateMyProfile,
  uploadUserAvatar,
} from "@/lib/profile/profileActions";
import { signOut } from "@/lib/supabase/authActions";

export function ProfileSettingsSheet({
  profile,
  friendships,
  onClose,
  onProfileUpdated,
  onFriendshipsChanged,
  onSignedOut,
  onOpenSetup,
}: {
  profile: UserProfile | null;
  friendships: FriendshipRecord[];
  onClose: () => void;
  onProfileUpdated: (p: UserProfile) => void;
  onFriendshipsChanged: () => void;
  onSignedOut: () => void;
  onOpenSetup: () => void;
}) {
  const [nickname, setNickname] = useState(profile?.nickname ?? "МойПрофиль");
  const [username, setUsername] = useState(profile?.username ?? "my_tag");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [hideFromSearch, setHideFromSearch] = useState(profile?.hide_from_search ?? false);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? "");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const incomingRequests = friendships.filter(
    (f) => profile && f.friend_id === profile.id && f.status === "pending"
  );
  const acceptedFriends = friendships.filter((f) => f.status === "accepted");

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setSaving(true);
    setStatusMsg("Сжатие в 256×256 WebP...");
    try {
      const publicUrl = await uploadUserAvatar(profile.id, file);
      setAvatarUrl(publicUrl);
      onProfileUpdated({ ...profile, avatar_url: publicUrl });
      setStatusMsg("Аватарка обновлена");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!profile) {
      onClose();
      return;
    }
    setSaving(true);
    setStatusMsg("");
    try {
      const cleanUser = username.trim().replace(/^@/, "").toLowerCase();
      if (cleanUser !== profile.username.toLowerCase()) {
        const available = await checkUsernameAvailable(cleanUser);
        if (!available) {
          setStatusMsg("Этот @username занят или некорректен");
          setSaving(false);
          return;
        }
      }
      const updated = await updateMyProfile(profile.id, {
        nickname: nickname.trim() || profile.nickname,
        username: cleanUser,
        bio: bio.trim(),
        hide_from_search: hideFromSearch,
      });
      onProfileUpdated(updated);
      setStatusMsg("Сохранено");
      setTimeout(onClose, 500);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", stiffness: 340, damping: 28, mass: 0.7 }}
      className="absolute inset-x-0 bottom-0 z-40 max-h-[88%] overflow-y-auto no-scrollbar rounded-t-[34px] p-6 bg-[#0d0d12]/95 backdrop-blur-3xl border-t border-white/20 space-y-4"
    >
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-bold">Профиль и заявки</h3>
        <button
          onClick={onClose}
          className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center active:scale-95"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {profile && (
        <div className="flex items-center gap-3.5">
          <button
            onClick={() => fileRef.current?.click()}
            className="relative w-14 h-14 rounded-full overflow-hidden border border-white/20 bg-white/10 shrink-0 group"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-sm font-bold">
                {nickname.slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="absolute inset-0 bg-black/45 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
              <Camera className="w-4 h-4 text-white" />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarFile}
            className="hidden"
          />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold truncate">{nickname}</p>
            <p className="text-[11px] text-white/45 truncate">@{username}</p>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={32}
          placeholder="Никнейм"
          className="w-full rounded-xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-xs focus:outline-none"
        />
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          maxLength={30}
          placeholder="@username"
          className="w-full rounded-xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-xs focus:outline-none"
        />
        <input
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={160}
          placeholder="О себе (видно только при клике на имя)"
          className="w-full rounded-xl px-3.5 py-2.5 bg-white/[0.07] border border-white/15 text-xs focus:outline-none"
        />
      </div>

      <label className="flex items-center justify-between py-2 px-3 rounded-xl bg-white/[0.05] border border-white/10 cursor-pointer">
        <span className="text-xs text-white/80">Скрыть меня из поиска</span>
        <input
          type="checkbox"
          checked={hideFromSearch}
          onChange={(e) => setHideFromSearch(e.target.checked)}
          className="accent-white w-4 h-4"
        />
      </label>

      {incomingRequests.length > 0 && (
        <div className="space-y-2 pt-1">
          <p className="text-[11px] text-white/50">Входящие заявки</p>
          {incomingRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between p-2 rounded-xl bg-white/[0.06] border border-white/10"
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={req.otherProfile?.avatar_url || "/icons/icon-192.png"}
                  alt=""
                  className="w-7 h-7 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">
                    {req.otherProfile?.nickname || "Пользователь"}
                  </p>
                  <p className="text-[10px] text-white/45 truncate">
                    @{req.otherProfile?.username || "user"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={async () => {
                    await acceptFriendRequest(req.id);
                    onFriendshipsChanged();
                  }}
                  className="w-7 h-7 rounded-full bg-white text-black flex items-center justify-center"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={async () => {
                    await removeFriendship(req.id);
                    onFriendshipsChanged();
                  }}
                  className="w-7 h-7 rounded-full bg-white/10 text-white/75 flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {acceptedFriends.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] text-white/50 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5" /> Друзья ({acceptedFriends.length})
          </p>
          {acceptedFriends.map((fr) => (
            <div
              key={fr.id}
              className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/[0.04]"
            >
              <span className="text-xs truncate">
                {fr.otherProfile?.nickname || "Друг"}{" "}
                <span className="text-white/40">@{fr.otherProfile?.username}</span>
              </span>
              <button
                onClick={async () => {
                  await removeFriendship(fr.id);
                  onFriendshipsChanged();
                }}
                className="text-white/40 hover:text-rose-400 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {statusMsg && <p className="text-center text-xs text-amber-300/90">{statusMsg}</p>}

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full py-3 rounded-2xl bg-white text-black font-semibold text-xs active:scale-[0.98] transition disabled:opacity-60"
      >
        Сохранить
      </button>

      <div className="flex items-center justify-between pt-1">
        <button
          onClick={onOpenSetup}
          className="text-[11px] text-white/45 hover:text-white/80"
        >
          Ключи Supabase
        </button>
        {profile && (
          <button
            onClick={async () => {
              await signOut();
              onSignedOut();
            }}
            className="text-[11px] text-rose-400/90 hover:text-rose-300 flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" /> Выйти
          </button>
        )}
      </div>
    </motion.div>
  );
}
