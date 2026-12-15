import type { DeviceType, ServiceType } from "@/types/syncmusic";

export interface StreamCardModel {
  userId: string;
  username: string;
  nickname: string;
  bio: string;
  avatarUrl: string;
  service: ServiceType;
  device: DeviceType;
  isFriend: boolean;
  isDemo: boolean;
  audioRelayReady: boolean;
  listeners: string[];
  track: {
    title: string;
    artist: string;
    coverUrl: string;
    positionMs: number;
    durationMs: number;
    isPlaying: boolean;
    receivedAtMonoMs: number;
  };
}

export function createDemoFriends(): StreamCardModel[] {
  const nowMono = typeof performance !== "undefined" ? performance.now() : 0;
  return [
    {
      userId: "demo-1",
      username: "danya_st",
      nickname: "Даня",
      bio: "Фонк и ночная электроника",
      avatarUrl: "/demo/cover-1.png",
      service: "yandex",
      device: "android",
      isFriend: true,
      isDemo: true,
      audioRelayReady: false,
      listeners: ["/demo/cover-2.png", "/demo/cover-3.png"],
      track: {
        title: "Catch Catch",
        artist: "YENA",
        coverUrl: "/demo/cover-1.png",
        positionMs: 101000,
        durationMs: 180000,
        isPlaying: true,
        receivedAtMonoMs: nowMono,
      },
    },
    {
      userId: "demo-2",
      username: "alina_wave",
      nickname: "Алина",
      bio: "Инди и ночной поп на репите",
      avatarUrl: "/demo/cover-2.png",
      service: "apple",
      device: "iphone",
      isFriend: true,
      isDemo: true,
      audioRelayReady: false,
      listeners: ["/demo/cover-4.png"],
      track: {
        title: "After Hours",
        artist: "The Weeknd",
        coverUrl: "/demo/cover-2.png",
        positionMs: 148000,
        durationMs: 361000,
        isPlaying: true,
        receivedAtMonoMs: nowMono,
      },
    },
    {
      userId: "demo-3",
      username: "maxim_cyberpunk",
      nickname: "МаксимКосмонавт",
      bio: "Синтвейв за работой на MacBook",
      avatarUrl: "/demo/cover-3.png",
      service: "vk",
      device: "macbook",
      isFriend: true,
      isDemo: true,
      audioRelayReady: false,
      listeners: [],
      track: {
        title: "Nightcall",
        artist: "Kavinsky",
        coverUrl: "/demo/cover-3.png",
        positionMs: 188000,
        durationMs: 258000,
        isPlaying: true,
        receivedAtMonoMs: nowMono,
      },
    },
    {
      userId: "demo-4",
      username: "kirill_pro_player",
      nickname: "КириллАлександрович",
      bio: "Музыка под вечерние катки",
      avatarUrl: "/demo/cover-4.png",
      service: "spotify",
      device: "windows",
      isFriend: false,
      isDemo: true,
      audioRelayReady: false,
      listeners: [],
      track: {
        title: "Starboy",
        artist: "The Weeknd, Daft Punk",
        coverUrl: "/demo/cover-4.png",
        positionMs: 64000,
        durationMs: 230000,
        isPlaying: true,
        receivedAtMonoMs: nowMono,
      },
    },
  ];
}
