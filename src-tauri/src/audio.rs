use crate::api;
use crate::storage::{
    self, AppSettings, AudioSourceType, PrayerAudioConfig, PrayerName, QuranPlaybackMode,
    QuranSelection,
};
use crate::AppState;
use chrono::Local;
use rodio::cpal::traits::{DeviceTrait, HostTrait};
use rodio::{Decoder, OutputStream, OutputStreamHandle, Sink, Source};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs::File;
use std::io::{BufReader, Cursor, Write};
use std::path::PathBuf;
use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError, Sender, SyncSender};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;

pub const ADHAN_PLAYER_LABEL: &str = "adhan-player";
pub const QURAN_SOURCE_URL: &str =
    "https://github.com/Mohamedd-Ashraf/quran-surah-reciter-audio/releases/tag/surah-reciter-ar.mahermuaiqly";
const QURAN_RELEASE_BASE_URL: &str =
    "https://github.com/Mohamedd-Ashraf/quran-surah-reciter-audio/releases/download/surah-reciter-ar.mahermuaiqly";
const QURAN_RELEASE_API_URL: &str =
    "https://api.github.com/repos/Mohamedd-Ashraf/quran-surah-reciter-audio/releases/tags/surah-reciter-ar.mahermuaiqly";
static QURAN_DOWNLOAD_COUNTER: AtomicU64 = AtomicU64::new(0);

enum AudioCmd {
    PlayFile {
        path: PathBuf,
        generation: u64,
    },
    PlayBytes {
        bytes: Arc<[u8]>,
        generation: u64,
    },
    AppendFiles {
        segments: Vec<AudioSegment>,
        generation: u64,
        response: SyncSender<Result<bool, String>>,
    },
    Stop {
        generation: u64,
    },
    SetOutputDevice {
        name: Option<String>,
        response: SyncSender<Result<(), String>>,
    },
}

struct AudioSegment {
    path: PathBuf,
    start: Option<Duration>,
    end: Option<Duration>,
}

#[derive(Debug, Serialize)]
pub struct QuranSourceInfo {
    pub source_url: &'static str,
    pub cache_directory: String,
    pub last_fetched_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct QuranTimings {
    surah: u16,
    ayahs: Vec<QuranAyahTiming>,
}

#[derive(Debug, Deserialize)]
struct QuranAyahTiming {
    ayah: u16,
    #[serde(rename = "startMs")]
    start_ms: u64,
    #[serde(rename = "endMs")]
    end_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AudioOutputDevice {
    pub name: String,
    pub is_default: bool,
}

const DEFAULT_AUDIO_BASE_URL: &str =
    "https://raw.githubusercontent.com/x1t9/praywithme/main/adhan";
const MAX_STREAM_AUDIO_BYTES: usize = 100 * 1024 * 1024;
const YOUTUBE_ACTIVITY_SCRIPT: &str = r#"(() => {
    const startedAt = Date.now();
    const markEnded = () => {
        const title = document.title.replace(/\s\[praywithme-(playing|ended)\]$/, "");
        document.title = `${title} [praywithme-ended]`;
    };
    const attach = () => {
        const video = document.querySelector("video");
        if (video) {
            const title = document.title.replace(/\s\[praywithme-(playing|ended)\]$/, "");
            document.title = `${title} [praywithme-playing]`;
            video.addEventListener("ended", markEnded, { once: true });
            video.addEventListener("error", markEnded, { once: true });
        } else if (Date.now() - startedAt >= 90000) {
            markEnded();
        } else {
            setTimeout(attach, 500);
        }
    };
    attach();
})();"#;

#[derive(Clone)]
pub struct AudioManager {
    tx: Sender<AudioCmd>,
    playing: Arc<Mutex<bool>>,
    play_lock: Arc<tokio::sync::Mutex<()>>,
    generation: Arc<AtomicU64>,
}

impl AudioManager {
    pub fn new(output_device: Option<String>) -> Self {
        let (tx, rx) = mpsc::channel::<AudioCmd>();
        let playing = Arc::new(Mutex::new(false));
        let playing_flag = Arc::clone(&playing);
        let generation = Arc::new(AtomicU64::new(0));
        let playback_generation = Arc::clone(&generation);

        // Dedicated audio thread because `rodio::OutputStream` is `!Send` on Windows/macOS.
        std::thread::spawn(move || {
            let mut selected_device = output_device;
            let mut stream = open_output_stream(selected_device.as_deref()).ok();
            let mut active_sink: Option<Sink> = None;
            let mut active_generation = None;

            loop {
                let recv_res = if active_sink.is_some() {
                    rx.recv_timeout(Duration::from_millis(250))
                } else {
                    rx.recv().map_err(|_| RecvTimeoutError::Disconnected)
                };

                match recv_res {
                    Ok(AudioCmd::PlayFile { path, generation }) => {
                        if playback_generation.load(Ordering::SeqCst) != generation {
                            continue;
                        }
                        if let Some(sink) = active_sink.take() {
                            sink.stop();
                        }
                        active_generation = None;
                        if stream.is_none() {
                            stream = open_output_stream(selected_device.as_deref()).ok();
                        }
                        if let Some((_, handle)) = &stream {
                            if let Ok(file) = File::open(&path) {
                                if let Ok(source) = Decoder::new(BufReader::new(file)) {
                                    if let Ok(sink) = Sink::try_new(handle) {
                                        sink.append(source);
                                        active_sink = Some(sink);
                                        active_generation = Some(generation);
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
                    Ok(AudioCmd::PlayBytes { bytes, generation }) => {
                        if playback_generation.load(Ordering::SeqCst) != generation {
                            continue;
                        }
                        if let Some(sink) = active_sink.take() {
                            sink.stop();
                        }
                        active_generation = None;
                        if stream.is_none() {
                            stream = open_output_stream(selected_device.as_deref()).ok();
                        }
                        if let Some((_, handle)) = &stream {
                            let source = Decoder::new(BufReader::new(Cursor::new(bytes)));
                            if let Ok(source) = source {
                                if let Ok(sink) = Sink::try_new(handle) {
                                    sink.append(source);
                                    active_sink = Some(sink);
                                    active_generation = Some(generation);
                                    if let Ok(mut flag) = playing_flag.lock() {
                                        *flag = true;
                                    }
                                    continue;
                                }
                            }
                        }
                        if let Ok(mut flag) = playing_flag.lock() {
                            *flag = false;
                        }
                    }
                    Ok(AudioCmd::AppendFiles {
                        segments,
                        generation,
                        response,
                    }) => {
                        if playback_generation.load(Ordering::SeqCst) != generation {
                            let _ = response.send(Ok(false));
                            continue;
                        }
                        if active_generation != Some(generation) {
                            if let Some(sink) = active_sink.take() {
                                sink.stop();
                            }
                            active_generation = None;
                            if stream.is_none() {
                                stream = open_output_stream(selected_device.as_deref()).ok();
                            }
                            active_sink = stream
                                .as_ref()
                                .and_then(|(_, handle)| Sink::try_new(handle).ok());
                            if active_sink.is_none() {
                                let _ = response.send(Err(
                                    "Failed to open the audio output for Quran playback"
                                        .to_string(),
                                ));
                                continue;
                            }
                            active_generation = Some(generation);
                        }

                        let result = active_sink
                            .as_ref()
                            .ok_or_else(|| "Quran audio sink is unavailable".to_string())
                            .and_then(|sink| {
                                for segment in segments {
                                    append_audio_segment(sink, segment)?;
                                }
                                Ok(true)
                            });
                        if result.is_err() {
                            if let Some(sink) = active_sink.take() {
                                sink.stop();
                            }
                            active_generation = None;
                            if let Ok(mut flag) = playing_flag.lock() {
                                *flag = false;
                            }
                        } else if let Ok(mut flag) = playing_flag.lock() {
                            *flag = true;
                        }
                        let _ = response.send(result);
                    }
                    Ok(AudioCmd::Stop { generation }) => {
                        if playback_generation.load(Ordering::SeqCst) != generation {
                            continue;
                        }
                        if let Some(sink) = active_sink.take() {
                            sink.stop();
                        }
                        active_generation = None;
                        if let Ok(mut flag) = playing_flag.lock() {
                            *flag = false;
                        }
                    }
                    Ok(AudioCmd::SetOutputDevice { name, response }) => {
                        match open_output_stream(name.as_deref()) {
                            Ok(next_stream) => {
                                if let Some(sink) = active_sink.take() {
                                    sink.stop();
                                }
                                active_generation = None;
                                stream = Some(next_stream);
                                selected_device = name;
                                if let Ok(mut flag) = playing_flag.lock() {
                                    *flag = false;
                                }
                                let _ = response.send(Ok(()));
                            }
                            Err(error) => {
                                let _ = response.send(Err(error));
                            }
                        }
                    }
                    Err(RecvTimeoutError::Timeout) => {
                        if let Some(sink) = &active_sink {
                            if sink.empty() {
                                active_sink = None;
                                active_generation = None;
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
            generation,
        }
    }

    pub fn play_local_file(&self, path: PathBuf) -> Result<u64, String> {
        if !path.exists() {
            return Err(format!("Audio file not found: {}", path.display()));
        }
        let generation = self.generation.fetch_add(1, Ordering::SeqCst) + 1;
        self.tx
            .send(AudioCmd::PlayFile { path, generation })
            .map_err(|e| format!("Audio thread error: {e}"))?;
        Ok(generation)
    }

    pub fn play_audio_bytes(&self, bytes: Arc<[u8]>) -> Result<u64, String> {
        if bytes.is_empty() {
            return Err("Audio stream returned no data".to_string());
        }
        let generation = self.generation.fetch_add(1, Ordering::SeqCst) + 1;
        self.tx
            .send(AudioCmd::PlayBytes { bytes, generation })
            .map_err(|e| format!("Audio thread error: {e}"))?;
        Ok(generation)
    }

    fn append_files(&self, generation: u64, segments: Vec<AudioSegment>) -> Result<bool, String> {
        if self.generation.load(Ordering::SeqCst) != generation {
            return Ok(false);
        }
        let (response_tx, response_rx) = mpsc::sync_channel(1);
        self.tx
            .send(AudioCmd::AppendFiles {
                segments,
                generation,
                response: response_tx,
            })
            .map_err(|e| format!("Audio thread error: {e}"))?;
        response_rx
            .recv()
            .map_err(|e| format!("Audio thread did not confirm Quran playback: {e}"))?
    }

    pub fn stop_local(&self) {
        let generation = self.generation.fetch_add(1, Ordering::SeqCst) + 1;
        let _ = self.tx.send(AudioCmd::Stop { generation });
    }

    pub fn set_output_device(&self, name: Option<String>) -> Result<(), String> {
        let (response_tx, response_rx) = mpsc::sync_channel(1);
        self.tx
            .send(AudioCmd::SetOutputDevice {
                name,
                response: response_tx,
            })
            .map_err(|e| format!("Audio thread error: {e}"))?;
        response_rx
            .recv()
            .map_err(|e| format!("Audio thread did not confirm output device: {e}"))?
    }

    pub fn is_playing_local(&self) -> bool {
        self.playing.lock().map(|g| *g).unwrap_or(false)
    }
}

fn append_audio_segment(sink: &Sink, segment: AudioSegment) -> Result<(), String> {
    let file = File::open(&segment.path)
        .map_err(|e| format!("Could not open Quran audio {}: {e}", segment.path.display()))?;
    let decoder = Decoder::new(BufReader::new(file)).map_err(|e| {
        format!(
            "Could not decode Quran audio {}: {e}",
            segment.path.display()
        )
    })?;

    match (segment.start, segment.end) {
        (Some(start), Some(end)) if end > start => {
            sink.append(decoder.skip_duration(start).take_duration(end - start));
        }
        (None, None) => sink.append(decoder),
        (None, Some(end)) if end > Duration::from_secs(0) => {
            sink.append(decoder.take_duration(end));
        }
        _ => return Err("Invalid Quran audio segment timing".to_string()),
    }
    Ok(())
}

pub fn list_output_devices() -> Result<Vec<AudioOutputDevice>, String> {
    let host = rodio::cpal::default_host();
    let default_name = host
        .default_output_device()
        .and_then(|device| device.name().ok());
    let devices = host
        .output_devices()
        .map_err(|e| format!("Failed to enumerate audio output devices: {e}"))?;
    let mut output = Vec::new();

    for device in devices {
        let name = device
            .name()
            .map_err(|e| format!("Failed to read audio output device name: {e}"))?;
        if !output
            .iter()
            .any(|entry: &AudioOutputDevice| entry.name == name)
        {
            output.push(AudioOutputDevice {
                is_default: default_name.as_deref() == Some(name.as_str()),
                name,
            });
        }
    }

    Ok(output)
}

fn open_output_stream(
    device_name: Option<&str>,
) -> Result<(OutputStream, OutputStreamHandle), String> {
    match device_name {
        Some(name) => {
            let host = rodio::cpal::default_host();
            let devices = host
                .output_devices()
                .map_err(|e| format!("Failed to enumerate audio output devices: {e}"))?;
            let device = devices
                .filter_map(|device| match device.name() {
                    Ok(candidate) if candidate == name => Some(Ok(device)),
                    Ok(_) => None,
                    Err(error) => Some(Err(error)),
                })
                .next()
                .transpose()
                .map_err(|e| format!("Failed to read audio output device name: {e}"))?
                .ok_or_else(|| format!("Audio output device is no longer available: {name}"))?;
            OutputStream::try_from_device(&device)
                .map_err(|e| format!("Failed to open audio output device '{name}': {e}"))
        }
        None => OutputStream::try_default()
            .map_err(|e| format!("Failed to open the system audio output: {e}")),
    }
}

fn parse_stream_url(raw_url: &str) -> Result<reqwest::Url, String> {
    let url = reqwest::Url::parse(raw_url.trim())
        .map_err(|error| format!("Invalid stream URL: {error}"))?;
    if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
        return Err("Stream URL must use HTTP or HTTPS".to_string());
    }
    Ok(url)
}

async fn fetch_stream_audio(raw_url: &str) -> Result<Arc<[u8]>, String> {
    let url = parse_stream_url(raw_url)?;
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(|error| format!("Could not prepare stream request: {error}"))?;
    let mut response = client
        .get(url)
        .send()
        .await
        .map_err(|error| format!("Could not fetch stream audio: {error}"))?;
    if !response.status().is_success() {
        return Err(format!(
            "Stream URL returned HTTP status {}",
            response.status()
        ));
    }
    if response
        .content_length()
        .map(|length| length > MAX_STREAM_AUDIO_BYTES as u64)
        .unwrap_or(false)
    {
        return Err("Stream audio exceeds the 100 MiB size limit".to_string());
    }

    let mut bytes = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|error| format!("Could not read stream audio: {error}"))?
    {
        if bytes.len().saturating_add(chunk.len()) > MAX_STREAM_AUDIO_BYTES {
            return Err("Stream audio exceeds the 100 MiB size limit".to_string());
        }
        bytes.extend_from_slice(&chunk);
    }
    if bytes.is_empty() {
        return Err("Stream URL returned no audio data".to_string());
    }

    let bytes: Arc<[u8]> = bytes.into();
    let mut decoder = Decoder::new(BufReader::new(Cursor::new(Arc::clone(&bytes))))
        .map_err(|error| format!("Stream URL did not return supported audio: {error}"))?;
    if decoder.next().is_none() {
        return Err("Stream URL did not contain decodable audio".to_string());
    }
    Ok(bytes)
}

/// Plays configured audio, falling back to the bundled GitHub Adhan when offline.
pub async fn play_prayer_audio(
    app: &AppHandle,
    audio: &AudioManager,
    config: &PrayerAudioConfig,
    settings: &AppSettings,
    prayer: PrayerName,
) -> Result<String, String> {
    let _guard = audio.play_lock.lock().await;
    stop_all_audio(app, audio);

    let (message, generation) = match config.source_type {
        AudioSourceType::LocalFile => {
            let path = if let Some(path) =
                resolve_fallback_path(&config.local_file_path, &settings.global_fallback_file)
            {
                path
            } else {
                ensure_default_audio(prayer, false).await?
            };
            let generation = audio.play_local_file(path.clone())?;
            (
                format!("Playing local audio for {prayer}: {}", path.display()),
                Some(generation),
            )
        }
        AudioSourceType::YouTube => {
            if api::check_internet().await {
                let url = build_autoplay_youtube_url(&config.youtube_url);
                open_youtube_player(app, &url, prayer)?;
                (format!("Playing YouTube Adhan for {prayer}"), None)
            } else {
                let fallback = resolve_fallback_path(
                    &config.fallback_file_path,
                    &settings.global_fallback_file,
                );
                let fallback = match fallback {
                    Some(path) => path,
                    None => ensure_default_audio(prayer, false).await?,
                };
                let generation = audio.play_local_file(fallback.clone())?;
                (
                    format!(
                        "Offline fallback: playing local audio for {prayer}: {}",
                        fallback.display()
                    ),
                    Some(generation),
                )
            }
        }
        AudioSourceType::StreamLink => match fetch_stream_audio(&config.stream_url).await {
            Ok(bytes) => {
                let generation = audio.play_audio_bytes(bytes)?;
                (
                    format!("Playing linked audio for {prayer}"),
                    Some(generation),
                )
            }
            Err(stream_error) => {
                let fallback = resolve_fallback_path(
                    &config.fallback_file_path,
                    &settings.global_fallback_file,
                );
                let fallback = match fallback {
                        Some(path) => path,
                        None => ensure_default_audio(prayer, false).await.map_err(|error| {
                            format!(
                                "Could not play stream link ({stream_error}); offline fallback failed: {error}"
                            )
                        })?,
                    };
                let generation = audio.play_local_file(fallback.clone())?;
                (
                    format!(
                        "Could not play stream link ({stream_error}); using offline fallback: {}",
                        fallback.display()
                    ),
                    Some(generation),
                )
            }
        },
    };

    if settings.quran_enabled {
        if let Some(generation) = generation {
            match quran_tracks_for_settings(prayer, config, settings) {
                Ok(tracks) => {
                    start_quran_after_adhan(app.clone(), audio.clone(), generation, tracks);
                }
                Err(error) => notify_quran_error(app, &error),
            }
        } else {
            notify_quran_error(
                app,
                "Automatic Quran playback requires local audio playback for the Adhan.",
            );
        }
    }

    Ok(message)
}

#[derive(Clone, Copy)]
struct QuranTrack {
    surah: u16,
    ayah_range: Option<(u16, u16)>,
    max_duration: Option<Duration>,
}

fn quran_tracks(prayer: PrayerName, selection: QuranSelection) -> Vec<QuranTrack> {
    let selection = match selection {
        QuranSelection::Recommended => match prayer {
            PrayerName::Fajr => QuranSelection::Yaseen,
            PrayerName::Dhuhr => QuranSelection::ShortSurahs,
            PrayerName::Asr => QuranSelection::AnNaba,
            PrayerName::Maghrib | PrayerName::Isha => QuranSelection::AlMulk,
        },
        other => other,
    };

    let track = |surah, ayah_range| QuranTrack {
        surah,
        ayah_range,
        max_duration: None,
    };
    match selection {
        QuranSelection::Yaseen => vec![track(36, None)],
        QuranSelection::AlWaqiah => vec![track(56, None)],
        QuranSelection::ShortSurahs | QuranSelection::AlMuawwidhat => {
            vec![track(112, None), track(113, None), track(114, None)]
        }
        QuranSelection::AnNaba => vec![track(78, None)],
        QuranSelection::AlAsr => vec![track(103, None)],
        QuranSelection::AlMulk => vec![track(67, None)],
        QuranSelection::LastTwoBaqarah => vec![track(2, Some((285, 286)))],
        QuranSelection::AsSajdah => vec![track(32, None)],
        QuranSelection::AsSajdahAndAlMuawwidhat => {
            vec![
                track(32, None),
                track(112, None),
                track(113, None),
                track(114, None),
            ]
        }
        QuranSelection::Recommended => unreachable!("recommended selections are resolved above"),
    }
}

fn quran_tracks_for_settings(
    prayer: PrayerName,
    _config: &PrayerAudioConfig,
    settings: &AppSettings,
) -> Result<Vec<QuranTrack>, String> {
    match settings.quran_mode {
        QuranPlaybackMode::Standard1 => Ok(quran_tracks(prayer, QuranSelection::Recommended)),
        QuranPlaybackMode::Standard2 => Ok(match prayer {
            PrayerName::Fajr => quran_tracks(prayer, QuranSelection::AlWaqiah),
            PrayerName::Dhuhr => quran_tracks(prayer, QuranSelection::ShortSurahs),
            PrayerName::Asr => quran_tracks(prayer, QuranSelection::AlAsr),
            PrayerName::Maghrib => quran_tracks(prayer, QuranSelection::LastTwoBaqarah),
            PrayerName::Isha => quran_tracks(prayer, QuranSelection::AsSajdahAndAlMuawwidhat),
        }),
        QuranPlaybackMode::TimeBased => {
            let minutes = settings
                .quran_time_minutes
                .get(&prayer)
                .copied()
                .unwrap_or(15)
                .clamp(1, 120);
            let duration = Duration::from_secs(u64::from(minutes) * 60);
            let mut tracks = quran_tracks(prayer, QuranSelection::Recommended);
            for track in &mut tracks {
                track.max_duration = Some(duration);
            }
            Ok(tracks)
        }
        QuranPlaybackMode::SurahBased => parse_surah_pattern(
            settings
                .quran_surah_patterns
                .get(&prayer)
                .map(String::as_str)
                .unwrap_or(""),
        ),
        QuranPlaybackMode::Custom => {
            let mut tracks = parse_surah_pattern(
                settings
                    .quran_surah_patterns
                    .get(&prayer)
                    .map(String::as_str)
                    .unwrap_or(""),
            )?;
            let minutes = settings
                .quran_time_minutes
                .get(&prayer)
                .copied()
                .unwrap_or(0)
                .clamp(0, 120);
            if minutes > 0 {
                let duration = Duration::from_secs(u64::from(minutes) * 60);
                for track in &mut tracks {
                    track.max_duration = Some(duration);
                }
            }
            Ok(tracks)
        }
    }
}

fn parse_surah_pattern(pattern: &str) -> Result<Vec<QuranTrack>, String> {
    if pattern.trim().eq_ignore_ascii_case("all") {
        return Ok((1..=114)
            .map(|surah| QuranTrack {
                surah,
                ayah_range: None,
                max_duration: None,
            })
            .collect());
    }
    let mut tracks = Vec::new();
    for item in pattern
        .split(',')
        .map(str::trim)
        .filter(|item| !item.is_empty())
    {
        let (first, last) = match item.split_once('-') {
            Some((first, last)) => {
                let first = first.trim().parse::<u16>().map_err(|_| {
                    format!("Invalid surah range '{item}'. Use numbers from 1 to 114.")
                })?;
                let last = last.trim().parse::<u16>().map_err(|_| {
                    format!("Invalid surah range '{item}'. Use numbers from 1 to 114.")
                })?;
                (first, last)
            }
            None => {
                let surah = item.parse::<u16>().map_err(|_| {
                    format!("Invalid surah number '{item}'. Use numbers from 1 to 114.")
                })?;
                (surah, surah)
            }
        };
        if first == 0 || last > 114 || first > last {
            return Err(format!(
                "Invalid surah range '{item}'. Use ascending numbers from 1 to 114."
            ));
        }
        for surah in first..=last {
            tracks.push(QuranTrack {
                surah,
                ayah_range: None,
                max_duration: None,
            });
            if tracks.len() > 20 {
                return Err("Choose up to 20 surahs per prayer.".to_string());
            }
        }
    }

    if tracks.is_empty() {
        return Err("Enter at least one surah number, for example 1,2,6-9.".to_string());
    }
    Ok(tracks)
}

fn start_quran_after_adhan(
    app: AppHandle,
    audio: AudioManager,
    generation: u64,
    tracks: Vec<QuranTrack>,
) {
    tauri::async_runtime::spawn(async move {
        let segments = match prepare_quran_segments(&app, tracks).await {
            Ok(segments) => segments,
            Err(error) => {
                notify_quran_error(&app, &error);
                return;
            }
        };

        if let Err(error) = audio.append_files(generation, segments) {
            notify_quran_error(&app, &error);
        }
    });
}

fn notify_quran_error(app: &AppHandle, error: &str) {
    let _ = app
        .notification()
        .builder()
        .title("PrayWithMe Quran audio error")
        .body(format!("Could not play Quran audio: {error}"))
        .show();
}

async fn prepare_quran_segments(
    app: &AppHandle,
    tracks: Vec<QuranTrack>,
) -> Result<Vec<AudioSegment>, String> {
    let mut segments = Vec::with_capacity(tracks.len());
    let mut remaining_duration = tracks.iter().find_map(|track| track.max_duration);

    for track in tracks {
        if remaining_duration == Some(Duration::from_secs(0)) {
            break;
        }
        let audio_name = format!("{:03}.mp3", track.surah);
        let audio_url = format!("{QURAN_RELEASE_BASE_URL}/{audio_name}");
        let audio_path = cache_quran_asset(app, &audio_name, &audio_url).await?;
        let (start, end) = if let Some((first_ayah, last_ayah)) = track.ayah_range {
            let timings_name = format!("{:03}.timings.json", track.surah);
            let timings_url = format!("{QURAN_RELEASE_BASE_URL}/{timings_name}");
            let timings_path = cache_quran_asset(app, &timings_name, &timings_url).await?;
            let raw = std::fs::read(&timings_path).map_err(|e| {
                format!(
                    "Could not read Quran timing file {}: {e}",
                    timings_path.display()
                )
            })?;
            let timings: QuranTimings = serde_json::from_slice(&raw)
                .map_err(|e| format!("Could not parse Quran timing file: {e}"))?;
            if timings.surah != track.surah {
                return Err(format!(
                    "Quran timing file has surah {}, expected {}",
                    timings.surah, track.surah
                ));
            }
            let first = timings
                .ayahs
                .iter()
                .find(|ayah| ayah.ayah == first_ayah)
                .ok_or_else(|| {
                    format!("Missing timing for surah {} ayah {first_ayah}", track.surah)
                })?;
            let last = timings
                .ayahs
                .iter()
                .find(|ayah| ayah.ayah == last_ayah)
                .ok_or_else(|| {
                    format!("Missing timing for surah {} ayah {last_ayah}", track.surah)
                })?;
            (
                Some(Duration::from_millis(first.start_ms)),
                Some(Duration::from_millis(last.end_ms)),
            )
        } else if let Some(remaining) = remaining_duration {
            let file = File::open(&audio_path).map_err(|e| {
                format!(
                    "Could not open Quran audio {} to determine its duration: {e}",
                    audio_path.display()
                )
            })?;
            let decoder = Decoder::new(BufReader::new(file)).map_err(|e| {
                format!("Could not decode Quran audio {}: {e}", audio_path.display())
            })?;
            let duration = decoder
                .total_duration()
                .map(|track_duration| track_duration.min(remaining))
                .unwrap_or(remaining);
            if duration == Duration::from_secs(0) {
                return Err(format!("Quran audio has no duration: {audio_name}"));
            }
            remaining_duration = Some(remaining.saturating_sub(duration));
            (None, Some(duration))
        } else {
            (None, None)
        };

        segments.push(AudioSegment {
            path: audio_path,
            start,
            end,
        });
    }

    Ok(segments)
}

async fn cache_quran_asset(app: &AppHandle, file_name: &str, url: &str) -> Result<PathBuf, String> {
    let directory = quran_cache_directory(app)?;
    let path = directory.join(file_name);
    if cached_audio_exists(&path) {
        return Ok(path);
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(120))
        .build()
        .map_err(|e| format!("Could not create Quran download client: {e}"))?;
    let response = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Quran download failed for {file_name}: {e}"))?;
    if !response.status().is_success() {
        return Err(format!(
            "Quran download failed for {file_name}: HTTP {}",
            response.status()
        ));
    }
    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Could not read Quran download {file_name}: {e}"))?;
    if bytes.is_empty() {
        return Err(format!("Quran download was empty: {file_name}"));
    }

    let download_id = QURAN_DOWNLOAD_COUNTER.fetch_add(1, Ordering::SeqCst);
    let temporary_path =
        path.with_extension(format!("download-{}-{download_id}", std::process::id()));
    let result_path = path.clone();
    let bytes = bytes.to_vec();
    tokio::task::spawn_blocking(move || {
        if cached_audio_exists(&result_path) {
            return Ok(());
        }
        std::fs::create_dir_all(&directory)
            .map_err(|e| format!("Could not create Quran audio folder: {e}"))?;
        let mut file = File::create(&temporary_path)
            .map_err(|e| format!("Could not save Quran audio download: {e}"))?;
        if let Err(error) = file.write_all(&bytes).and_then(|_| file.sync_all()) {
            drop(file);
            let _ = std::fs::remove_file(&temporary_path);
            return Err(format!("Could not save Quran audio download: {error}"));
        }
        drop(file);
        match std::fs::rename(&temporary_path, &result_path) {
            Ok(()) => Ok(()),
            Err(_error) if cached_audio_exists(&result_path) => {
                let _ = std::fs::remove_file(&temporary_path);
                Ok(())
            }
            Err(error) => {
                let _ = std::fs::remove_file(&temporary_path);
                Err(format!("Could not cache Quran audio file: {error}"))
            }
        }
    })
    .await
    .map_err(|e| format!("Quran audio cache task failed: {e}"))??;
    record_quran_fetch(app)?;

    Ok(path)
}

pub fn quran_source_info(app: &AppHandle) -> Result<QuranSourceInfo, String> {
    let cache_directory = quran_cache_directory(app)?;
    let settings = app
        .state::<AppState>()
        .settings
        .lock()
        .map_err(|_| "Settings lock poisoned")?
        .clone();
    Ok(QuranSourceInfo {
        source_url: QURAN_SOURCE_URL,
        cache_directory: cache_directory.display().to_string(),
        last_fetched_at: settings.quran_last_fetched_at,
    })
}

pub async fn refresh_quran_source(app: &AppHandle) -> Result<(), String> {
    let response = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .user_agent("PrayWithMe")
        .build()
        .map_err(|e| format!("Could not create Quran catalog client: {e}"))?
        .get(QURAN_RELEASE_API_URL)
        .send()
        .await
        .map_err(|e| format!("Could not refresh the Quran source: {e}"))?;
    if !response.status().is_success() {
        return Err(format!(
            "Could not refresh the Quran source: GitHub returned HTTP {}",
            response.status()
        ));
    }

    let release: Value = response
        .json()
        .await
        .map_err(|e| format!("Could not read the Quran release details: {e}"))?;
    let assets = release
        .get("assets")
        .and_then(Value::as_array)
        .ok_or_else(|| "The Quran release did not contain an asset list".to_string())?;
    for required_asset in ["001.mp3", "114.mp3"] {
        if !assets
            .iter()
            .any(|asset| asset.get("name").and_then(Value::as_str) == Some(required_asset))
        {
            return Err(format!(
                "The Quran release is missing the expected asset {required_asset}"
            ));
        }
    }

    record_quran_fetch(app)?;
    Ok(())
}

fn quran_cache_directory(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_local_data_dir()
        .map(|path| path.join("quran"))
        .map_err(|e| format!("Failed to resolve Quran audio folder: {e}"))
}

fn record_quran_fetch(app: &AppHandle) -> Result<(), String> {
    let fetched_at = Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let state = app.state::<AppState>();
    let mut settings = state
        .settings
        .lock()
        .map_err(|_| "Settings lock poisoned")?;
    settings.quran_last_fetched_at = Some(fetched_at);
    storage::save_settings(app, &settings)?;
    let _ = app.emit("state-updated", ());
    Ok(())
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
    fn stream_source_accepts_only_http_urls() {
        assert_eq!(
            parse_stream_url(" https://example.com/adhan.mp3 ")
                .unwrap()
                .scheme(),
            "https"
        );
        assert!(parse_stream_url("file:///adhan.mp3").is_err());
        assert!(parse_stream_url("not a url").is_err());
    }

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

    #[test]
    fn recommended_quran_tracks_follow_prayer_time_choices() {
        let expected = [
            (PrayerName::Fajr, 36),
            (PrayerName::Dhuhr, 112),
            (PrayerName::Asr, 78),
            (PrayerName::Maghrib, 67),
            (PrayerName::Isha, 67),
        ];

        for (prayer, first_surah) in expected {
            assert_eq!(
                quran_tracks(prayer, QuranSelection::Recommended)[0].surah,
                first_surah
            );
        }
        assert_eq!(
            quran_tracks(PrayerName::Maghrib, QuranSelection::LastTwoBaqarah)[0].ayah_range,
            Some((285, 286))
        );
    }

    #[test]
    fn short_quran_recitations_play_all_three_surahs_in_order() {
        let surahs: Vec<_> = quran_tracks(PrayerName::Dhuhr, QuranSelection::ShortSurahs)
            .into_iter()
            .map(|track| track.surah)
            .collect();

        assert_eq!(surahs, [112, 113, 114]);
    }

    #[test]
    fn surah_patterns_expand_ranges_in_order_and_reject_invalid_values() {
        let tracks = parse_surah_pattern("1,2,6-9").unwrap();
        let surahs: Vec<_> = tracks.into_iter().map(|track| track.surah).collect();

        assert_eq!(surahs, [1, 2, 6, 7, 8, 9]);
        assert!(parse_surah_pattern("9-6").is_err());
        assert!(parse_surah_pattern("115").is_err());
    }

    #[test]
    fn custom_mode_supports_all_surahs_and_zero_minute_unlimited_playback() {
        let mut settings = AppSettings::default();
        settings.quran_mode = QuranPlaybackMode::Custom;
        settings
            .quran_surah_patterns
            .insert(PrayerName::Fajr, "all".to_string());
        settings
            .quran_time_minutes
            .insert(PrayerName::Fajr, 0);
        let tracks =
            quran_tracks_for_settings(PrayerName::Fajr, &PrayerAudioConfig::default(), &settings)
                .unwrap();

        assert_eq!(tracks.len(), 114);
        assert_eq!(tracks[0].surah, 1);
        assert_eq!(tracks[113].surah, 114);
        assert_eq!(tracks[0].max_duration, None);
    }

    #[test]
    fn second_standard_uses_alternate_recommendations_and_time_based_caps_playback() {
        let mut settings = AppSettings::default();
        let config = PrayerAudioConfig::default();

        settings.quran_mode = QuranPlaybackMode::Standard2;
        assert_eq!(
            quran_tracks_for_settings(PrayerName::Maghrib, &config, &settings).unwrap()[0]
                .ayah_range,
            Some((285, 286))
        );
        let isha_surahs: Vec<_> = quran_tracks_for_settings(PrayerName::Isha, &config, &settings)
            .unwrap()
            .into_iter()
            .map(|track| track.surah)
            .collect();
        assert_eq!(isha_surahs, [32, 112, 113, 114]);

        settings.quran_mode = QuranPlaybackMode::TimeBased;
        settings.quran_time_minutes.insert(PrayerName::Fajr, 7);
        assert_eq!(
            quran_tracks_for_settings(PrayerName::Fajr, &config, &settings).unwrap()[0]
                .max_duration,
            Some(Duration::from_secs(420))
        );
        settings.quran_time_minutes.remove(&PrayerName::Dhuhr);
        assert_eq!(
            quran_tracks_for_settings(PrayerName::Dhuhr, &config, &settings).unwrap()[0]
                .max_duration,
            Some(Duration::from_secs(900))
        );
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
        "fajr.mp3" => include_bytes!("../../adhan/fajr.mp3"),
        "dhuhr-asr-maghrib-isha.mp3" => {
            include_bytes!("../../adhan/dhuhr-asr-maghrib-isha.mp3")
        }
        _ => unreachable!("only the two built-in Adhan names are requested"),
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
        .on_page_load(|window, payload| {
            if payload.event() == tauri::webview::PageLoadEvent::Finished {
                if let Err(error) = window.eval(YOUTUBE_ACTIVITY_SCRIPT) {
                    eprintln!("Could not monitor YouTube Adhan playback: {error}");
                }
            }
        })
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
