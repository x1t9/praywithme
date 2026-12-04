use crate::api;
use crate::audio;
use crate::storage::{self, PrayerCache, PrayerName};
use crate::AppState;
use chrono::{Local, NaiveTime};
use std::collections::HashSet;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;

/// Performs an immediate 7-day sync if online and updates `prayer_cache.json`.
/// Serialized via `AppState::sync_lock` so concurrent syncs cannot overwrite newer data.
pub async fn sync_prayers(app: &AppHandle) -> Result<PrayerCache, String> {
    let state = app.state::<AppState>();
    let _sync_guard = state.sync_lock.lock().await;

    let settings = {
        let guard = state
            .settings
            .lock()
            .map_err(|_| "Settings lock poisoned")?;
        guard.clone()
    };

    let days = api::fetch_7day_schedule(&settings).await?;
    let now_str = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();

    let cache = PrayerCache {
        emirate: settings.emirate.clone(),
        country_code: settings.quran_country_code.clone(),
        last_synced_at: Some(now_str),
        days,
    };

    storage::save_cache(app, &cache)?;
    if let Ok(mut guard) = state.cache.lock() {
        *guard = cache.clone();
    }
    let _ = app.emit("state-updated", ());
    Ok(cache)
}

/// Spawns the 1-second background scheduler for daily sync, pre-prayer
/// notifications, and exact-minute Adhan playback.
pub fn start_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        // Initial sync on startup (non-fatal if offline; falls back to 7-day cache).
        let _ = sync_prayers(&app).await;

        let mut ticker = tokio::time::interval(Duration::from_secs(1));
        let mut last_date = Local::now().format("%Y-%m-%d").to_string();
        let mut triggered: HashSet<String> = HashSet::new();

        loop {
            ticker.tick().await;

            let now = Local::now();
            let today = now.format("%Y-%m-%d").to_string();
            let current_hhmm = now.format("%H:%M").to_string();

            // Day rollover: clear daily triggers and attempt 7-day refresh.
            if today != last_date {
                last_date = today.clone();
                triggered.clear();
                let _ = sync_prayers(&app).await;
            }

            let (settings, today_times) = {
                let state = app.state::<AppState>();
                let settings = state.settings.lock().map(|g| g.clone()).unwrap_or_default();
                let cache = state.cache.lock().map(|g| g.clone()).unwrap_or_default();
                let times = cache.for_date(&today).cloned();
                (settings, times)
            };

            let Some(times) = today_times else {
                continue;
            };

            for prayer in PrayerName::all() {
                let Some(config) = settings.prayers.get(&prayer) else {
                    continue;
                };
                if !config.enabled {
                    continue;
                }

                let prayer_hhmm = times.time_for(prayer);
                let Ok(prayer_time) = NaiveTime::parse_from_str(prayer_hhmm, "%H:%M") else {
                    continue;
                };

                // 1. Pre-prayer popup notification (e.g., 5, 10, or custom minutes before).
                if settings.reminder_minutes > 0 {
                    let prayer_dt = now.date_naive().and_time(prayer_time);
                    let reminder_dt =
                        prayer_dt - chrono::Duration::minutes(settings.reminder_minutes as i64);
                    let reminder_hhmm = reminder_dt.format("%H:%M").to_string();
                    let reminder_key = format!("{today}:{prayer}:reminder");

                    if reminder_dt.date() == now.date_naive()
                        && current_hhmm == reminder_hhmm
                        && !triggered.contains(&reminder_key)
                    {
                        triggered.insert(reminder_key);
                        let mins = settings.reminder_minutes;
                        let unit = if mins == 1 { "minute" } else { "minutes" };
                        let _ = app
                            .notification()
                            .builder()
                            .title("PrayWithMe")
                            .body(format!("{prayer} prayer time starts in {mins} {unit}"))
                            .show();
                    }
                }

                // 2. Exact prayer minute: trigger audio + notification.
                let adhan_key = format!("{today}:{prayer}:adhan");
                if current_hhmm == prayer_hhmm && !triggered.contains(&adhan_key) {
                    triggered.insert(adhan_key);

                    let _ = app
                        .notification()
                        .builder()
                        .title("PrayWithMe")
                        .body(format!("It is time for {prayer} prayer ({prayer_hhmm})"))
                        .show();

                    if !settings.muted {
                        let app_clone = app.clone();
                        let cfg_clone = config.clone();
                        let settings_clone = settings.clone();
                        tauri::async_runtime::spawn(async move {
                            let state = app_clone.state::<AppState>();
                            if let Err(error) = audio::play_prayer_audio(
                                &app_clone,
                                &state.audio,
                                &cfg_clone,
                                &settings_clone,
                                prayer,
                            )
                            .await
                            {
                                let _ = app_clone
                                    .notification()
                                    .builder()
                                    .title("PrayWithMe audio error")
                                    .body(format!("Could not play {prayer}: {error}"))
                                    .show();
                            }
                        });
                    }
                }
            }
        }
    });
}
