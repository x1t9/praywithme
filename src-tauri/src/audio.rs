use crate::api;
use crate::storage::{AppSettings, AudioSourceType, PrayerAudioConfig, PrayerName};
use rodio::{Decoder, OutputStream, Sink};
use std::fs::File;
use std::io::{BufReader, Write};
use std::path::PathBuf;
use std::process::Command;
use std::sync::mpsc::{self, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

pub const ADHAN_PLAYER_LABEL: &str = "adhan-player";

enum AudioCmd {
    PlayFile(PathBuf),
    Stop,
}

const DEFAULT_AUDIO_BASE_URL: &str =
    "https://raw.githubusercontent.com/x1t9/praywithme/main/playlist";

#[derive(Clone)]
pub struct AudioManager {
    tx: Sender<AudioCmd>,
    playing: Arc<Mutex<bool>>,
    play_lock: Arc<tokio::sync::Mutex<()>>,
}

impl AudioManager {
    pub fn new() -> Self {
        let (tx, rx) = mpsc::channel::<AudioCmd>();
        let playing = Arc::new(Mutex::new(false));
        let playing_flag = Arc::clone(&playing);

        // Dedicated audio thread because `rodio::OutputStream` is `!Send` on Windows/macOS.
        std::thread::spawn(move || {
            let mut stream = OutputStream::try_default().ok();
            let mut active_sink: Option<Sink> = None;

            loop {
                let recv_res = if active_sink.is_some() {
                    rx.recv_timeout(Duration::from_millis(250))
                } else {
                    rx.recv().map_err(|_| RecvTimeoutError::Disconnected)
                };

                match recv_res {
                    Ok(AudioCmd::PlayFile(path)) => {
                        if let Some(sink) = active_sink.take() {
                            sink.stop();
                        }
                        if stream.is_none() {
                            stream = OutputStream::try_default().ok();
                        }
                        if let Some((_, handle)) = &stream {
                            if let Ok(file) = File::open(&path) {
                                if let Ok(source) = Decoder::new(BufReader::new(file)) {
                                    if let Ok(sink) = Sink::try_new(handle) {
                                        sink.append(source);
                                        active_sink = Some(sink);
                                        if let Ok(mut flag) = playing_flag.lock() {
                                            *flag = true;
                                        }
                                        continue;
                                    }
                                }
                            }
                        }
                        if let Ok(mut flag) = playing_flag.lock() {
                            *flag = false;
                        }
                    }
                    Ok(AudioCmd::Stop) => {
                        if let Some(sink) = active_sink.take() {
                            sink.stop();
                        }
                        if let Ok(mut flag) = playing_flag.lock() {
                            *flag = false;
                        }
                    }
                    Err(RecvTimeoutError::Timeout) => {
                        if let Some(sink) = &active_sink {
                            if sink.empty() {
                                active_sink = None;
                                if let Ok(mut flag) = playing_flag.lock() {
                                    *flag = false;
                                }
                            }
                        }
                    }
                    Err(RecvTimeoutError::Disconnected) => break,
                }
            }
        });

        Self {
            tx,
            playing,
            play_lock: Arc::new(tokio::sync::Mutex::new(())),
        }
    }

    pub fn play_local_file(&self, path: PathBuf) -> Result<(), String> {
        if !path.exists() {
            return Err(format!("Audio file not found: {}", path.display()));
        }
        self.tx
            .send(AudioCmd::PlayFile(path))
            .map_err(|e| format!("Audio thread error: {e}"))
    }

    pub fn stop_local(&self) {
        let _ = self.tx.send(AudioCmd::Stop);
    }

    pub fn is_playing_local(&self) -> bool {
        self.playing.lock().map(|g| *g).unwrap_or(false)
    }
}

/// Plays configured audio, falling back to the bundled GitHub playlist when offline.
pub async fn play_prayer_audio(
    app: &AppHandle,
    audio: &AudioManager,
    config: &PrayerAudioConfig,
    settings: &AppSettings,
    prayer: PrayerName,
) -> Result<String, String> {
    let _guard = audio.play_lock.lock().await;
    stop_all_audio(app, audio);

    match config.source_type {
        AudioSourceType::LocalFile => {
            let path = if let Some(path) =
                resolve_fallback_path(&config.local_file_path, &settings.global_fallback_file)
            {
                path
            } else {
                ensure_default_audio(prayer, false).await?
            };
            audio.play_local_file(path.clone())?;
            Ok(format!(
                "Playing local audio for {prayer}: {}",
                path.display()
            ))
        }
        AudioSourceType::YouTube => {
            if api::check_internet().await {
                let url = build_autoplay_youtube_url(&config.youtube_url);
                open_youtube_player(app, &url, prayer)?;
                Ok(format!("Playing YouTube Adhan for {prayer}"))
            } else {
                let fallback = resolve_fallback_path(
                    &config.fallback_file_path,
                    &settings.global_fallback_file,
                );
                let fallback = match fallback {
                    Some(path) => path,
                    None => ensure_default_audio(prayer, false).await?,
                };
                audio.play_local_file(fallback.clone())?;
                Ok(format!(
                    "Offline fallback: playing local audio for {prayer}: {}",
                    fallback.display()
                ))
            }
        }
    }
}

pub fn default_audio_helper_requested() -> bool {
    std::env::args().any(|arg| arg == "--praywithme-download-default-audio")
}

pub async fn run_default_audio_helper() -> Result<(), String> {
    let exe = std::env::current_exe()
        .map_err(|e| format!("Failed to locate application executable: {e}"))?;
    let directory = exe
        .parent()
        .ok_or_else(|| "Application executable has no parent directory".to_string())?
        .join(".praywithme");
    let args: Vec<String> = std::env::args().collect();
    let file_name = args
        .windows(2)
        .find(|pair| pair[0] == "--praywithme-download-default-audio")
        .map(|pair| pair[1].as_str())
        .ok_or_else(|| "Missing default audio file selection".to_string())?;
    if !matches!(file_name, "fajr.mp3" | "dhuhr-asr-maghrib-isha.mp3") {
        return Err("Invalid default audio file selection".to_string());
    }
    download_default_audio_file(&directory, file_name).await
}

pub async fn download_default_audio_for_app() -> Result<String, String> {
    let fajr_path = ensure_default_audio(PrayerName::Fajr, true).await?;
    let other_path = ensure_default_audio(PrayerName::Dhuhr, true).await?;
    Ok(format!(
        "Default prayer audio cached at {} and {}",
        fajr_path.display(),
        other_path.display()
    ))
}

async fn ensure_default_audio(prayer: PrayerName, try_github: bool) -> Result<PathBuf, String> {
    let exe = std::env::current_exe()
        .map_err(|e| format!("Failed to locate application executable: {e}"))?;
    let directory = exe
        .parent()
        .ok_or_else(|| "Application executable has no parent directory".to_string())?
        .join(".praywithme");
    let file_name = default_audio_file_name(prayer);
    let path = directory.join(file_name);
    if cached_audio_exists(&path) {
        return Ok(path);
    }

    let prepare_file = if try_github {
        download_default_audio_file(&directory, file_name).await
    } else {
        cache_bundled_audio_file(&directory, file_name)
    };

    match prepare_file {
        Ok(()) => Ok(path),
        Err(error) if is_permission_error(&error) => {
            request_elevated_audio_cache_write(file_name)?;
            for _ in 0..90 {
                if cached_audio_exists(&path) {
                    return Ok(path);
                }
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
            Err(format!(
                "Administrator approval did not create the default audio file: {}",
                path.display()
            ))
        }
        Err(error) => Err(format!(
            "Could not cache the default audio file at {}: {error}",
            path.display()
        )),
    }
}

fn cache_bundled_audio_file(directory: &std::path::Path, file_name: &str) -> Result<(), String> {
    std::fs::create_dir_all(directory).map_err(|e| format!("{}: {e}", e.kind()))?;
    let path = directory.join(file_name);
    if cached_audio_exists(&path) {
        return Ok(());
    }

    let temp_path = path.with_extension("mp3.tmp");
    let mut file = File::create(&temp_path).map_err(|e| format!("{}: {e}", e.kind()))?;
    file.write_all(default_audio_bytes(file_name))
        .map_err(|e| format!("{}: {e}", e.kind()))?;
    file.sync_all().map_err(|e| format!("{}: {e}", e.kind()))?;
    std::fs::rename(&temp_path, &path).map_err(|e| format!("{}: {e}", e.kind()))
}

fn default_audio_file_name(prayer: PrayerName) -> &'static str {
    match prayer {
        PrayerName::Fajr => "fajr.mp3",
        PrayerName::Dhuhr | PrayerName::Asr | PrayerName::Maghrib | PrayerName::Isha => {
            "dhuhr-asr-maghrib-isha.mp3"
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn bundled_default_audio_is_grouped_by_prayer() {
        assert_eq!(default_audio_file_name(PrayerName::Fajr), "fajr.mp3");
        for prayer in [
            PrayerName::Dhuhr,
            PrayerName::Asr,
            PrayerName::Maghrib,
            PrayerName::Isha,
        ] {
            assert_eq!(
                default_audio_file_name(prayer),
                "dhuhr-asr-maghrib-isha.mp3"
            );
        }
    }
}

async fn download_default_audio_file(
    directory: &std::path::Path,
    file_name: &str,
) -> Result<(), String> {
    std::fs::create_dir_all(directory).map_err(|e| format!("{}: {e}", e.kind()))?;
    let path = directory.join(file_name);
    if cached_audio_exists(&path) {
        return Ok(());
    }

    let url = format!("{DEFAULT_AUDIO_BASE_URL}/{file_name}");
    let temp_path = path.with_extension("mp3.download");
    let download_path = temp_path.clone();
    let download_url = url.clone();
    let result = tokio::task::spawn_blocking(move || {
        Command::new(curl_program())
            .args([
                "--fail",
                "--location",
                "--silent",
                "--show-error",
                "--max-time",
                "30",
            ])
            .arg("--output")
            .arg(&download_path)
            .arg(&download_url)
            .output()
    })
    .await
    .map_err(|e| format!("Audio download command task failed: {e}"))?;

    let downloaded = match result {
        Ok(output) if output.status.success() && cached_audio_exists(&temp_path) => true,
        Ok(output) => {
            let _ = std::fs::remove_file(&temp_path);
            eprintln!(
                "GitHub audio download failed for {url}: {}",
                String::from_utf8_lossy(&output.stderr).trim()
            );
            false
        }
        Err(error) => {
            let _ = std::fs::remove_file(&temp_path);
            eprintln!("Could not run curl for {url}: {error}");
            false
        }
    };

    if downloaded {
        let file = File::open(&temp_path).map_err(|e| format!("{}: {e}", e.kind()))?;
        file.sync_all().map_err(|e| format!("{}: {e}", e.kind()))?;
    } else {
        let mut file = File::create(&temp_path).map_err(|e| format!("{}: {e}", e.kind()))?;
        file.write_all(default_audio_bytes(file_name))
            .map_err(|e| format!("{}: {e}", e.kind()))?;
        file.sync_all().map_err(|e| format!("{}: {e}", e.kind()))?;
    }
    std::fs::rename(&temp_path, &path).map_err(|e| format!("{}: {e}", e.kind()))
}

#[cfg(windows)]
fn curl_program() -> &'static str {
    "curl.exe"
}

#[cfg(not(windows))]
fn curl_program() -> &'static str {
    "curl"
}

fn default_audio_bytes(file_name: &str) -> &'static [u8] {
    match file_name {
        "fajr.mp3" => include_bytes!("../../playlist/fajr.mp3"),
        "dhuhr-asr-maghrib-isha.mp3" => {
            include_bytes!("../../playlist/dhuhr-asr-maghrib-isha.mp3")
        }
        _ => unreachable!("only the two built-in playlist names are requested"),
    }
}

fn cached_audio_exists(path: &std::path::Path) -> bool {
    std::fs::metadata(path)
        .map(|metadata| metadata.is_file() && metadata.len() > 0)
        .unwrap_or(false)
}

fn is_permission_error(error: &str) -> bool {
    let error = error.to_ascii_lowercase();
    error.contains("permissiondenied") || error.contains("permission denied")
}

#[cfg(windows)]
fn request_elevated_audio_cache_write(file_name: &str) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use std::ptr;

    #[link(name = "shell32")]
    extern "system" {
        fn ShellExecuteW(
            hwnd: *mut std::ffi::c_void,
            operation: *const u16,
            file: *const u16,
            parameters: *const u16,
            directory: *const u16,
            show_command: i32,
        ) -> isize;
    }

    let exe = std::env::current_exe()
        .map_err(|e| format!("Failed to locate application executable: {e}"))?;
    let operation: Vec<u16> = "runas".encode_utf16().chain(Some(0)).collect();
    let file: Vec<u16> = exe.as_os_str().encode_wide().chain(Some(0)).collect();
    let parameters: Vec<u16> = format!("--praywithme-download-default-audio {file_name}")
        .encode_utf16()
        .chain(Some(0))
        .collect();
    let directory = exe
        .parent()
        .ok_or_else(|| "Application executable has no parent directory".to_string())?;
    let directory: Vec<u16> = directory.as_os_str().encode_wide().chain(Some(0)).collect();
    let result = unsafe {
        ShellExecuteW(
            ptr::null_mut(),
            operation.as_ptr(),
            file.as_ptr(),
            parameters.as_ptr(),
            directory.as_ptr(),
            0,
        )
    };
    if result <= 32 {
        return Err(
            "Windows could not start the administrator audio-cache helper (UAC may have been cancelled)"
                .to_string(),
        );
    }
    Ok(())
}

#[cfg(not(windows))]
fn request_elevated_audio_cache_write(_file_name: &str) -> Result<(), String> {
    Err(
        "Administrator elevation for the application audio folder is only available on Windows"
            .to_string(),
    )
}

pub fn stop_all_audio(app: &AppHandle, audio: &AudioManager) {
    audio.stop_local();
    if let Some(win) = app.get_webview_window(ADHAN_PLAYER_LABEL) {
        let _ = win.close();
    }
}

fn resolve_fallback_path(primary: &str, global: &str) -> Option<PathBuf> {
    let p = primary.trim();
    if !p.is_empty() {
        return Some(PathBuf::from(p));
    }
    let g = global.trim();
    if !g.is_empty() {
        return Some(PathBuf::from(g));
    }
    None
}

fn build_autoplay_youtube_url(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.contains("autoplay=") {
        return trimmed.to_string();
    }
    if trimmed.contains('?') {
        format!("{trimmed}&autoplay=1")
    } else {
        format!("{trimmed}?autoplay=1")
    }
}

fn open_youtube_player(app: &AppHandle, url: &str, prayer: PrayerName) -> Result<(), String> {
    let parsed: tauri::Url = url
        .parse()
        .map_err(|e| format!("Invalid YouTube URL '{url}': {e}"))?;

    let title = format!("PrayWithMe — {prayer} Adhan");
    if let Some(existing) = app.get_webview_window(ADHAN_PLAYER_LABEL) {
        let _ = existing.navigate(parsed);
        let _ = existing.set_title(&title);
        let _ = existing.show();
        let _ = existing.set_focus();
        return Ok(());
    }

    match WebviewWindowBuilder::new(app, ADHAN_PLAYER_LABEL, WebviewUrl::External(parsed))
        .title(&title)
        .inner_size(460.0, 300.0)
        .center()
        .build()
    {
        Ok(_) => Ok(()),
        Err(_) => {
            app.opener()
                .open_url(url, None::<&str>)
                .map_err(|e| format!("Failed to open YouTube URL: {e}"))?;
            Ok(())
        }
    }
}
