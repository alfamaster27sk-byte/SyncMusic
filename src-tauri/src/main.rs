#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod media_bridge;

use media_bridge::{read_system_now_playing, NowPlayingPayload};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager,
};
use tokio::time::{sleep, Duration};

#[tauri::command]
async fn get_system_now_playing() -> Option<NowPlayingPayload> {
    read_system_now_playing().await
}

#[tauri::command]
fn toggle_pip_widget(app: tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("mini-widget") {
        let visible = win.is_visible().unwrap_or(false);
        if visible {
            let _ = win.hide();
        } else {
            let _ = win.show();
            let _ = win.set_focus();
        }
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_system_now_playing,
            toggle_pip_widget
        ])
        .setup(|app| {
            let open_item = MenuItem::with_id(app, "open", "Открыть SyncMusic", true, None::<&str>)?;
            let pip_item = MenuItem::with_id(app, "pip", "Мини-виджет поверх окон", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Выйти", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &pip_item, &quit_item])?;

            TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "pip" => toggle_pip_widget(app.clone()),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                let mut last_signature = String::new();
                loop {
                    if let Some(payload) = read_system_now_playing().await {
                        let sig = format!(
                            "{}|{}|{}|{}",
                            payload.service, payload.title, payload.artist, payload.is_playing
                        );
                        if sig != last_signature {
                            last_signature = sig;
                            let _ = handle.emit("syncmusic://now-playing", payload);
                        }
                    }
                    sleep(Duration::from_millis(1500)).await;
                }
            });

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running SyncMusic desktop");
}
