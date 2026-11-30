use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

pub const DEFAULT_YOUTUBE_URL: &str = "https://www.youtube.com/watch?v=LgSIKWCovKs";
pub const DEFAULT_AWQAF_API_URL: &str = "https://api.government.ae/awqaf/v1/prayer-times";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PrayerName {
    Fajr,
    Dhuhr,
    Asr,
    Maghrib,
    Isha,
}

impl PrayerName {
    pub fn all() -> [PrayerName; 5] {
        [
            PrayerName::Fajr,
            PrayerName::Dhuhr,
            PrayerName::Asr,
            PrayerName::Maghrib,
            PrayerName::Isha,
        ]
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            PrayerName::Fajr => "Fajr",
            PrayerName::Dhuhr => "Dhuhr",
            PrayerName::Asr => "Asr",
            PrayerName::Maghrib => "Maghrib",
            PrayerName::Isha => "Isha",
        }
    }
}

impl std::fmt::Display for PrayerName {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.as_str())
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AudioSourceType {
    YouTube,
    LocalFile,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PrayerAudioConfig {
    pub enabled: bool,
    pub source_type: AudioSourceType,
    pub youtube_url: String,
    pub local_file_path: String,
    pub fallback_file_path: String,
}

impl Default for PrayerAudioConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            source_type: AudioSourceType::LocalFile,
            youtube_url: DEFAULT_YOUTUBE_URL.to_string(),
            local_file_path: String::new(),
            fallback_file_path: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct AppSettings {
    pub emirate: String,
    pub language: String,
    pub default_audio_prompted: bool,
    pub api_url: String,
    pub api_key: String,
    pub muted: bool,
    pub auto_start: bool,
    /// Minutes before prayer to show a popup notification (0 = disabled, e.g. 5, 10, or custom).
    pub reminder_minutes: u32,
    pub global_fallback_file: String,
    pub prayers: HashMap<PrayerName, PrayerAudioConfig>,
}

impl Default for AppSettings {
    fn default() -> Self {
        let mut prayers = HashMap::new();
        for p in PrayerName::all() {
            prayers.insert(p, PrayerAudioConfig::default());
        }
        Self {
            emirate: "Dubai".to_string(),
            language: system_language(),
            default_audio_prompted: false,
            api_url: DEFAULT_AWQAF_API_URL.to_string(),
            api_key: String::new(),
            muted: false,
            auto_start: true,
            reminder_minutes: 5,
            global_fallback_file: String::new(),
            prayers,
        }
    }
}

fn system_language() -> String {
    #[cfg(windows)]
    let locale = windows_user_locale().unwrap_or_default();

    #[cfg(not(windows))]
    let locale = std::env::var("LC_ALL")
        .or_else(|_| std::env::var("LC_MESSAGES"))
        .or_else(|_| std::env::var("LANG"))
        .unwrap_or_default();

    if locale
        .get(..2)
        .map(|language| language.eq_ignore_ascii_case("ar"))
        .unwrap_or(false)
    {
        "ar".to_string()
    } else {
        "en".to_string()
    }
}

#[cfg(windows)]
fn windows_user_locale() -> Option<String> {
    #[link(name = "kernel32")]
    extern "system" {
        fn GetUserDefaultLocaleName(locale_name: *mut u16, buffer_length: i32) -> i32;
    }

    let mut buffer = [0u16; 85];
    let length = unsafe { GetUserDefaultLocaleName(buffer.as_mut_ptr(), buffer.len() as i32) };
    if length <= 1 {
        return None;
    }
    Some(String::from_utf16_lossy(&buffer[..(length as usize - 1)]))
}

impl AppSettings {
    /// Ensure all 5 prayer slots exist even if an older settings file is loaded.
    pub fn ensure_all_prayers(&mut self) {
        for p in PrayerName::all() {
            self.prayers.entry(p).or_default();
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DayPrayerTimes {
    /// Format: YYYY-MM-DD
    pub date: String,
    /// Format: HH:MM (24-hour)
    pub fajr: String,
    pub dhuhr: String,
    pub asr: String,
    pub maghrib: String,
    pub isha: String,
}

impl DayPrayerTimes {
    pub fn time_for(&self, prayer: PrayerName) -> &str {
        match prayer {
            PrayerName::Fajr => &self.fajr,
            PrayerName::Dhuhr => &self.dhuhr,
            PrayerName::Asr => &self.asr,
            PrayerName::Maghrib => &self.maghrib,
            PrayerName::Isha => &self.isha,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct PrayerCache {
    pub emirate: String,
    /// Formatted as "YYYY-MM-DD HH:MM:SS"
    pub last_synced_at: Option<String>,
    pub days: Vec<DayPrayerTimes>,
}

impl PrayerCache {
    pub fn for_date(&self, date: &str) -> Option<&DayPrayerTimes> {
        self.days.iter().find(|d| d.date == date)
    }
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Failed to resolve local data dir: {e}"))?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create local data dir: {e}"))?;
    }
    Ok(dir)
}

pub fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("settings.json"))
}

pub fn cache_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("prayer_cache.json"))
}

pub fn load_settings(app: &AppHandle) -> AppSettings {
    let Ok(path) = settings_path(app) else {
        return AppSettings::default();
    };
    if !path.exists() {
        let defaults = AppSettings::default();
        let _ = save_settings(app, &defaults);
        return defaults;
    }
    match fs::read_to_string(&path) {
        Ok(raw) => match serde_json::from_str::<AppSettings>(&raw) {
            Ok(mut s) => {
                s.ensure_all_prayers();
                migrate_legacy_youtube_defaults(&mut s);
                s
            }
            Err(_) => AppSettings::default(),
        },
        Err(_) => AppSettings::default(),
    }
}

fn migrate_legacy_youtube_defaults(settings: &mut AppSettings) {
    for config in settings.prayers.values_mut() {
        if config.source_type == AudioSourceType::YouTube
            && config.youtube_url.trim() == DEFAULT_YOUTUBE_URL
            && config.local_file_path.trim().is_empty()
        {
            config.source_type = AudioSourceType::LocalFile;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_prayer_audio_defaults_to_local_playback() {
        assert_eq!(
            PrayerAudioConfig::default().source_type,
            AudioSourceType::LocalFile
        );
    }

    #[test]
    fn migrates_old_default_youtube_but_preserves_custom_urls() {
        let mut settings = AppSettings::default();
        let fajr = settings.prayers.get_mut(&PrayerName::Fajr).unwrap();
        fajr.source_type = AudioSourceType::YouTube;

        let dhuhr = settings.prayers.get_mut(&PrayerName::Dhuhr).unwrap();
        dhuhr.source_type = AudioSourceType::YouTube;
        dhuhr.youtube_url = "https://www.youtube.com/watch?v=custom".to_string();

        migrate_legacy_youtube_defaults(&mut settings);

        assert_eq!(
            settings.prayers[&PrayerName::Fajr].source_type,
            AudioSourceType::LocalFile
        );
        assert_eq!(
            settings.prayers[&PrayerName::Dhuhr].source_type,
            AudioSourceType::YouTube
        );
    }
}

fn atomic_write(path: &PathBuf, content: &str) -> Result<(), String> {
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, content)
        .map_err(|e| format!("Failed to write temp file {}: {e}", tmp_path.display()))?;
    fs::rename(&tmp_path, path)
        .map_err(|e| format!("Failed to commit file {}: {e}", path.display()))
}

pub fn save_settings(app: &AppHandle, settings: &AppSettings) -> Result<(), String> {
    let path = settings_path(app)?;
    let json = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;
    atomic_write(&path, &json)
}

pub fn load_cache(app: &AppHandle) -> PrayerCache {
    let Ok(path) = cache_path(app) else {
        return PrayerCache::default();
    };
    if !path.exists() {
        return PrayerCache::default();
    }
    fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<PrayerCache>(&raw).ok())
        .unwrap_or_default()
}

pub fn save_cache(app: &AppHandle, cache: &PrayerCache) -> Result<(), String> {
    let path = cache_path(app)?;
    let json = serde_json::to_string_pretty(cache)
        .map_err(|e| format!("Failed to serialize prayer_cache.json: {e}"))?;
    atomic_write(&path, &json)
}
