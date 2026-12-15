export type ServiceType = "yandex" | "apple" | "vk" | "spotify";
export type DeviceType = "android" | "iphone" | "macbook" | "windows";

export interface TrackPayload {
  title: string;
  artist: string;
  coverUrl: string;
  positionMs: number;
  durationMs: number;
  isPlaying: boolean;
  capturedAtMonoMs: number;
}

export interface LivePresenceState {
  userId: string;
  username: string;
  nickname: string;
  avatarUrl: string;
  service: ServiceType;
  device: DeviceType;
  listeningToHostId: string | null;
  audioRelayReady: boolean;
  track: TrackPayload | null;
}

export interface ReceivedPresenceState extends LivePresenceState {
  receivedAtMonoMs: number;
}

export interface HostControlSignal {
  targetHostId: string;
  senderId: string;
  senderAvatarUrl: string;
  action: "pause_req" | "next_req";
  sentAt: number;
}

export interface UserProfile {
  id: string;
  username: string;
  nickname: string;
  avatar_url: string;
  bio: string;
  hide_from_search: boolean;
  updated_at?: string;
}

export interface FriendshipRecord {
  id: string;
  user_id: string;
  friend_id: string;
  status: "pending" | "accepted";
  created_at: string;
  otherProfile?: UserProfile;
}

export type AudioRelayMode = "connecting" | "webrtc" | "fallback" | "idle";
