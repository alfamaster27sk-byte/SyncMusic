use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct NowPlayingPayload {
    pub title: String,
    pub artist: String,
    pub position_ms: u64,
    pub duration_ms: u64,
    pub is_playing: bool,
    pub service: String,
    pub device: String,
    pub captured_at_mono_ms: u64,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(target_os = "windows")]
pub async fn read_system_now_playing() -> Option<NowPlayingPayload> {
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };

    let manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
        .ok()?
        .get()
        .ok()?;
    let session = manager.GetCurrentSession().ok()?;
    let props = session.TryGetMediaPropertiesAsync().ok()?.get().ok()?;
    let playback = session.GetPlaybackInfo().ok()?;
    let timeline = session.GetTimelineProperties().ok()?;

    let title = props.Title().ok()?.to_string();
    if title.trim().is_empty() {
        return None;
    }
    let artist = props.Artist().ok().map(|s| s.to_string()).unwrap_or_default();

    let app_id = session
        .SourceAppUserModelId()
        .ok()
        .map(|s| s.to_string().to_lowercase())
        .unwrap_or_default();

    let service = if app_id.contains("yandex") {
        "yandex"
    } else if app_id.contains("spotify") {
        "spotify"
    } else if app_id.contains("apple") || app_id.contains("itunes") {
        "apple"
    } else {
        "vk"
    };

    let is_playing = playback.PlaybackStatus().ok()?
        == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;

    let pos_100ns = timeline.Position().ok().map(|t| t.Duration).unwrap_or(0).max(0) as u64;
    let end_100ns = timeline.EndTime().ok().map(|t| t.Duration).unwrap_or(0).max(10_000_000) as u64;

    Some(NowPlayingPayload {
        title,
        artist,
        position_ms: pos_100ns / 10_000,
        duration_ms: end_100ns / 10_000,
        is_playing,
        service: service.to_string(),
        device: "windows".to_string(),
        captured_at_mono_ms: now_ms(),
    })
}

#[cfg(target_os = "macos")]
pub async fn read_system_now_playing() -> Option<NowPlayingPayload> {
    use std::process::Command;

    let script = r#"
    if application "Spotify" is running then
      tell application "Spotify"
        if player state is playing then
          return "spotify|" & name of current track & "|" & artist of current track & "|" & (round (player position * 1000)) & "|" & (duration of current track)
        end if
      end tell
    end if
    if application "Music" is running then
      tell application "Music"
        if player state is playing then
          return "apple|" & name of current track & "|" & artist of current track & "|" & (round (player position * 1000)) & "|" & (round ((duration of current track) * 1000))
        end if
      end tell
    end if
    return ""
    "#;

    let output = Command::new("osascript").arg("-e").arg(script).output().ok()?;
    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if text.is_empty() {
        return None;
    }

    let parts: Vec<&str> = text.split('|').collect();
    if parts.len() < 5 {
        return None;
    }

    Some(NowPlayingPayload {
        service: parts[0].to_string(),
        title: parts[1].to_string(),
        artist: parts[2].to_string(),
        position_ms: parts[3].parse::<u64>().unwrap_or(0),
        duration_ms: parts[4].parse::<u64>().unwrap_or(180_000).max(1000),
        is_playing: true,
        device: "macbook".to_string(),
        captured_at_mono_ms: now_ms(),
    })
}

#[cfg(not(any(target_os = "windows", target_os = "macos")))]
pub async fn read_system_now_playing() -> Option<NowPlayingPayload> {
    None
}
