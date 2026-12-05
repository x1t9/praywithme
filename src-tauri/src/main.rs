#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod api;
mod audio;
mod scheduler;
mod storage;

use audio::AudioManager;
use serde::Serialize;
use std::sync::Mutex;
use storage::{AppSettings, PrayerCache, PrayerName};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

pub struct AppState {
    pub settings: Mutex<AppSettings>,
    pub cache: Mutex<PrayerCache>,
    pub audio: AudioManager,
    pub mute_menu_item: Mutex<Option<MenuItem<tauri::Wry>>>,
    pub sync_lock: tokio::sync::Mutex<()>,
}

#[derive(Serialize)]
pub struct FrontendState {
    pub settings: AppSettings,
    pub cache: PrayerCache,
    pub is_playing: bool,
}

#[tauri::command]
fn get_state(state: State<'_, AppState>) -> Result<FrontendState, String> {
    let settings = state
        .settings
        .lock()
        .map_err(|_| "Settings lock poisoned")?
        .clone();
    let cache = state
        .cache
        .lock()
        .map_err(|_| "Cache lock poisoned")?
        .clone();
    let is_playing = state.audio.is_playing_local();
    Ok(FrontendState {
        settings,
        cache,
        is_playing,
    })
}

#[tauri::command]
fn is_audio_active(app: AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    if state.audio.is_playing_local() {
        return Ok(true);
    }
    let Some(window) = app.get_webview_window(audio::ADHAN_PLAYER_LABEL) else {
        return Ok(false);
    };
    let title = window
        .title()
        .map_err(|error| format!("Could not read Adhan player status: {error}"))?;
    Ok(!title.contains("[praywithme-ended]"))
}

#[tauri::command]
async fn update_settings(
    app: AppHandle,
    state: State<'_, AppState>,
    new_settings: AppSettings,
) -> Result<FrontendState, String> {
    let (resync_needed, sanitized) = {
        let mut guard = state
            .settings
            .lock()
            .map_err(|_| "Settings lock poisoned")?;
        let changed = guard.emirate != new_settings.emirate
            || guard.quran_country_code != new_settings.quran_country_code
            || guard.api_provider != new_settings.api_provider
            || guard.api_url != new_settings.api_url
            || guard.api_key != new_settings.api_key;
        let mut next = new_settings;
        next.ensure_all_prayers();
        if guard.output_device != next.output_device {
            state.audio.set_output_device(next.output_device.clone())?;
        }
        *guard = next.clone();
        (changed, next)
    };

    storage::save_settings(&app, &sanitized)?;
    update_tray_mute_label(&state, sanitized.muted);
    sync_autostart(&app, sanitized.auto_start);

    if resync_needed {
        let _ = scheduler::sync_prayers(&app).await;
    }

    let _ = app.emit("state-updated", ());
    get_state(state)
}

#[tauri::command]
async fn list_country_areas(country_name: String) -> Result<Vec<api::LocationOption>, String> {
    api::fetch_country_areas(&country_name).await
}

#[tauri::command]
fn list_output_devices() -> Result<Vec<audio::AudioOutputDevice>, String> {
    audio::list_output_devices()
}

#[tauri::command]
async fn sync_now(app: AppHandle, state: State<'_, AppState>) -> Result<FrontendState, String> {
    scheduler::sync_prayers(&app).await?;
    get_state(state)
}

#[tauri::command]
async fn pick_audio_file(app: AppHandle) -> Result<Option<String>, String> {
    let file = tokio::task::spawn_blocking(move || {
        app.dialog()
            .file()
            .add_filter("Audio Files", &["mp3", "wav"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| format!("File picker task failed: {e}"))?;

    Ok(file.map(|f| f.to_string()))
}

#[tauri::command]
async fn test_play_prayer(
    app: AppHandle,
    state: State<'_, AppState>,
    prayer: PrayerName,
) -> Result<String, String> {
    let (settings, config) = {
        let guard = state
            .settings
            .lock()
            .map_err(|_| "Settings lock poisoned")?;
        let cfg = guard
            .prayers
            .get(&prayer)
            .cloned()
            .ok_or_else(|| format!("Missing config for {prayer}"))?;
        (guard.clone(), cfg)
    };
    audio::play_prayer_audio(&app, &state.audio, &config, &settings, prayer).await
}

#[tauri::command]
async fn download_default_audio() -> Result<String, String> {
    audio::download_default_audio_for_app().await
}

#[tauri::command]
fn get_quran_source_info(app: AppHandle) -> Result<audio::QuranSourceInfo, String> {
    audio::quran_source_info(&app)
}

#[tauri::command]
async fn refresh_quran_source(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<FrontendState, String> {
    audio::refresh_quran_source(&app).await?;
    get_state(state)
}

#[tauri::command]
fn stop_adhan(app: AppHandle, state: State<'_, AppState>) {
    audio::stop_all_audio(&app, &state.audio);
    let _ = app.emit("state-updated", ());
}

#[tauri::command]
fn toggle_mute(app: AppHandle, state: State<'_, AppState>) -> Result<bool, String> {
    let muted = {
        let mut guard = state
            .settings
            .lock()
            .map_err(|_| "Settings lock poisoned")?;
        guard.muted = !guard.muted;
        let m = guard.muted;
        storage::save_settings(&app, &guard)?;
        m
    };
    update_tray_mute_label(&state, muted);
    let _ = app.emit("state-updated", ());
    Ok(muted)
}

#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    app.opener()
        .open_url(&url, None::<&str>)
        .map_err(|e| format!("Failed to open URL: {e}"))
}

#[tauri::command]
fn set_radio_window(app: AppHandle, expanded: bool) -> Result<(), String> {
    let window = app
        .get_webview_window("main")
        .ok_or_else(|| "Main window not found".to_string())?;
    let (width, height) = if expanded {
        (1260.0, 860.0)
    } else {
        (420.0, 580.0)
    };
    window
        .set_size(tauri::LogicalSize::new(width, height))
        .map_err(|error| format!("Failed to resize main window: {error}"))?;
    window
        .center()
        .map_err(|error| format!("Failed to center main window: {error}"))
}

fn update_tray_mute_label(state: &AppState, muted: bool) {
    if let Ok(guard) = state.mute_menu_item.lock() {
        if let Some(item) = guard.as_ref() {
            let label = if muted { "Unmute" } else { "Mute" };
            let _ = item.set_text(label);
        }
    }
}

fn sync_autostart(app: &AppHandle, enabled: bool) {
    let autolaunch = app.autolaunch();
    if enabled {
        let _ = autolaunch.enable();
    } else {
        let _ = autolaunch.disable();
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
    }
}

fn setup_tray(app: &AppHandle, muted: bool) -> tauri::Result<()> {
    let open_item = MenuItem::with_id(app, "open", "Open", true, None::<&str>)?;
    let mute_label = if muted { "Unmute" } else { "Mute" };
    let mute_item = MenuItem::with_id(app, "mute", mute_label, true, None::<&str>)?;
    let stop_item = MenuItem::with_id(app, "stop", "Stop Adhan", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;

    {
        let state = app.state::<AppState>();
        if let Ok(mut guard) = state.mute_menu_item.lock() {
            *guard = Some(mute_item.clone());
        };
    }

    let menu = Menu::with_items(app, &[&open_item, &mute_item, &stop_item, &quit_item])?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("PrayWithMe — UAE Prayer Times")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main_window(app),
            "mute" => {
                let state = app.state::<AppState>();
                let _ = toggle_mute(app.clone(), state);
            }
            "stop" => {
                let state = app.state::<AppState>();
                audio::stop_all_audio(app, &state.audio);
                let _ = app.emit("state-updated", ());
            }
            "quit" => {
                let state = app.state::<AppState>();
                audio::stop_all_audio(app, &state.audio);
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    builder.build(app)?;
    Ok(())
}

fn main() {
    if audio::default_audio_helper_requested() {
        let result = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .map_err(|e| format!("Failed to start audio-cache helper runtime: {e}"))
            .and_then(|runtime| runtime.block_on(audio::run_default_audio_helper()));
        if let Err(error) = result {
            eprintln!("{error}");
            std::process::exit(1);
        }
        return;
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .setup(|app| {
            let handle = app.handle().clone();
            let settings = storage::load_settings(&handle);
            let cache = storage::load_cache(&handle);
            let muted = settings.muted;
            let auto_start = settings.auto_start;
            let output_device = settings.output_device.clone();

            app.manage(AppState {
                settings: Mutex::new(settings),
                cache: Mutex::new(cache),
                audio: AudioManager::new(output_device),
                mute_menu_item: Mutex::new(None),
                sync_lock: tokio::sync::Mutex::new(()),
            });

            setup_tray(&handle, muted)?;
            sync_autostart(&handle, auto_start);
            scheduler::start_scheduler(handle.clone());

            // If launched with `--minimized` (e.g. on Windows startup), stay hidden in tray.
            if std::env::args().any(|a| a == "--minimized") {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.hide();
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_state,
            is_audio_active,
            update_settings,
            list_country_areas,
            list_output_devices,
            sync_now,
            pick_audio_file,
            test_play_prayer,
            download_default_audio,
            get_quran_source_info,
            refresh_quran_source,
            stop_adhan,
            toggle_mute,
            open_external_url,
            set_radio_window,
        ])
        .run(tauri::generate_context!())
        .expect("error while running PrayWithMe");
}
