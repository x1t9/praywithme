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
    StreamLink,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum PrayerApiProvider {
    Awqaf,
    Aladhan,
    Custom,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum QuranSelection {
    Recommended,
    Yaseen,
    AlWaqiah,
    ShortSurahs,
    AnNaba,
    AlAsr,
    AlMulk,
    LastTwoBaqarah,
    AsSajdah,
    AlMuawwidhat,
    AsSajdahAndAlMuawwidhat,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum QuranPlaybackMode {
    Standard1,
    Standard2,
    TimeBased,
    SurahBased,
    Custom,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PrayerAudioConfig {
    pub enabled: bool,
    pub source_type: AudioSourceType,
    pub youtube_url: String,
    pub stream_url: String,
    pub local_file_path: String,
    pub fallback_file_path: String,
    pub quran_selection: QuranSelection,
}

impl Default for PrayerAudioConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            source_type: AudioSourceType::LocalFile,
            youtube_url: DEFAULT_YOUTUBE_URL.to_string(),
            stream_url: String::new(),
            local_file_path: String::new(),
            fallback_file_path: String::new(),
            quran_selection: QuranSelection::Recommended,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct AppSettings {
    pub emirate: String,
    pub language: String,
    pub default_audio_prompted: bool,
    pub api_provider: PrayerApiProvider,
    pub api_url: String,
    pub api_key: String,
    pub muted: bool,
    pub auto_start: bool,
    pub output_device: Option<String>,
    /// Minutes before prayer to show a popup notification (0 = disabled, e.g. 5, 10, or custom).
    pub reminder_minutes: u32,
    pub global_fallback_file: String,
    pub quran_enabled: bool,
    pub quran_mode: QuranPlaybackMode,
    pub quran_country_code: String,
    pub quran_time_minutes: HashMap<PrayerName, u32>,
    pub quran_surah_patterns: HashMap<PrayerName, String>,
    pub quran_last_fetched_at: Option<String>,
    pub prayers: HashMap<PrayerName, PrayerAudioConfig>,
}

impl Default for AppSettings {
    fn default() -> Self {
        let mut prayers = HashMap::new();
        for p in PrayerName::all() {
            prayers.insert(p, PrayerAudioConfig::default());
        }
        let quran_time_minutes = PrayerName::all().into_iter().map(|p| (p, 0)).collect();
        let quran_surah_patterns = [
            (PrayerName::Fajr, "36"),
            (PrayerName::Dhuhr, "112-114"),
            (PrayerName::Asr, "78"),
            (PrayerName::Maghrib, "67"),
            (PrayerName::Isha, "67"),
        ]
        .into_iter()
        .map(|(prayer, pattern)| (prayer, pattern.to_string()))
        .collect();
        Self {
            emirate: "Dubai".to_string(),
            language: system_language(),
            default_audio_prompted: false,
            api_provider: PrayerApiProvider::Aladhan,
            api_url: DEFAULT_AWQAF_API_URL.to_string(),
            api_key: String::new(),
            muted: false,
            auto_start: true,
            output_device: None,
            reminder_minutes: 5,
            global_fallback_file: String::new(),
            quran_enabled: false,
            quran_mode: QuranPlaybackMode::Standard1,
            quran_country_code: "AE".to_string(),
            quran_time_minutes,
            quran_surah_patterns,
            quran_last_fetched_at: None,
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
    /// Ensure every prayer has settings even if an older settings file is loaded.
    pub fn ensure_all_prayers(&mut self) {
        if matches!(
            self.quran_mode,
            QuranPlaybackMode::TimeBased | QuranPlaybackMode::SurahBased
        ) {
            self.quran_mode = QuranPlaybackMode::Custom;
        }
        for p in PrayerName::all() {
            self.prayers.entry(p).or_default();
            self.quran_time_minutes.entry(p).or_insert(0);
            self.quran_surah_patterns
                .entry(p)
                .or_insert_with(|| default_surah_pattern(p).to_string());
        }
    }
}

fn default_surah_pattern(prayer: PrayerName) -> &'static str {
    match prayer {
        PrayerName::Fajr => "36",
        PrayerName::Dhuhr => "112-114",
        PrayerName::Asr => "78",
        PrayerName::Maghrib => "67",
        PrayerName::Isha => "67",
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
    pub country_code: String,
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
        Ok(raw) => {
            let has_api_provider = serde_json::from_str::<serde_json::Value>(&raw)
                .ok()
                .and_then(|value| {
                    value
                        .as_object()
                        .map(|object| object.contains_key("api_provider"))
                })
                .unwrap_or(false);
            match serde_json::from_str::<AppSettings>(&raw) {
                Ok(mut settings) => {
                    settings.ensure_all_prayers();
                    migrate_legacy_youtube_defaults(&mut settings);
                    migrate_legacy_api_provider(&mut settings, has_api_provider);
                    settings
                }
                Err(_) => AppSettings::default(),
            }
        }
        Err(_) => AppSettings::default(),
    }
}

fn migrate_legacy_api_provider(settings: &mut AppSettings, has_api_provider: bool) {
    if !has_api_provider {
        if !settings.api_url.trim().is_empty() && settings.api_url.trim() != DEFAULT_AWQAF_API_URL {
            settings.api_provider = PrayerApiProvider::Custom;
        } else if settings.quran_country_code == "AE" && !settings.api_key.trim().is_empty() {
            settings.api_provider = PrayerApiProvider::Awqaf;
        } else {
            settings.api_provider = PrayerApiProvider::Aladhan;
        }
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
        let config = PrayerAudioConfig::default();
        assert_eq!(config.source_type, AudioSourceType::LocalFile);
        assert!(config.stream_url.is_empty());
    }

    #[test]
    fn older_prayer_audio_settings_default_to_no_stream_url() {
        let config = serde_json::from_str::<PrayerAudioConfig>(
            r#"{"enabled":true,"source_type":"local_file","youtube_url":"","local_file_path":"","fallback_file_path":""}"#,
        )
        .unwrap();

        assert!(config.stream_url.is_empty());
    }

    #[test]
    fn stream_link_source_and_url_are_saved_in_prayer_settings() {
        let mut config = PrayerAudioConfig::default();
        config.source_type = AudioSourceType::StreamLink;
        config.stream_url = "https://example.com/adhan.mp3".to_string();

        let restored =
            serde_json::from_str::<PrayerAudioConfig>(&serde_json::to_string(&config).unwrap())
                .unwrap();

        assert_eq!(restored.source_type, AudioSourceType::StreamLink);
        assert_eq!(restored.stream_url, "https://example.com/adhan.mp3");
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

    #[test]
    fn older_settings_default_to_the_system_output_device() {
        let settings = serde_json::from_str::<AppSettings>("{}").unwrap();

        assert_eq!(settings.output_device, None);
        assert_eq!(settings.api_provider, PrayerApiProvider::Aladhan);
    }

    #[test]
    fn legacy_custom_api_url_migrates_to_custom_provider() {
        let mut settings = AppSettings::default();
        settings.api_url = "https://example.com/prayer-times".to_string();

        migrate_legacy_api_provider(&mut settings, false);

        assert_eq!(settings.api_provider, PrayerApiProvider::Custom);
    }

    #[test]
    fn explicit_api_provider_is_not_overridden_by_legacy_url_migration() {
        let mut settings = AppSettings::default();
        settings.api_provider = PrayerApiProvider::Awqaf;
        settings.api_url = "https://example.com/prayer-times".to_string();

        migrate_legacy_api_provider(&mut settings, true);

        assert_eq!(settings.api_provider, PrayerApiProvider::Awqaf);
    }

    #[test]
    fn legacy_uae_api_key_migrates_to_awqaf_provider() {
        let mut settings = AppSettings::default();
        settings.api_key = "configured".to_string();

        migrate_legacy_api_provider(&mut settings, false);

        assert_eq!(settings.api_provider, PrayerApiProvider::Awqaf);
    }

    #[test]
    fn older_prayer_audio_settings_keep_custom_quran_selection_recommended() {
        let config = serde_json::from_str::<PrayerAudioConfig>(
            r#"{"enabled":true,"source_type":"local_file","youtube_url":"","local_file_path":"","fallback_file_path":""}"#,
        )
        .unwrap();

        assert_eq!(config.quran_selection, QuranSelection::Recommended);
    }

    #[test]
    fn older_settings_receive_default_quran_options_for_all_prayers() {
        let mut settings = serde_json::from_str::<AppSettings>("{}").unwrap();
        settings.ensure_all_prayers();

        assert!(!settings.quran_enabled);
        assert_eq!(settings.quran_mode, QuranPlaybackMode::Standard1);
        assert_eq!(settings.quran_country_code, "AE");
        assert_eq!(settings.quran_time_minutes[&PrayerName::Asr], 0);
        assert_eq!(settings.quran_surah_patterns[&PrayerName::Dhuhr], "112-114");
    }

    #[test]
    fn custom_quran_values_survive_mode_changes_and_settings_round_trips() {
        let mut settings = AppSettings::default();
        settings.quran_time_minutes.insert(PrayerName::Fajr, 23);
        settings
            .quran_surah_patterns
            .insert(PrayerName::Maghrib, "1,2,6-9".to_string());
        settings
            .prayers
            .get_mut(&PrayerName::Isha)
            .unwrap()
            .quran_selection = QuranSelection::AsSajdahAndAlMuawwidhat;
        settings.quran_mode = QuranPlaybackMode::Standard2;

        let serialized = serde_json::to_string(&settings).unwrap();
        let mut restored = serde_json::from_str::<AppSettings>(&serialized).unwrap();
        restored.ensure_all_prayers();

        assert_eq!(restored.quran_time_minutes[&PrayerName::Fajr], 23);
        assert_eq!(
            restored.quran_surah_patterns[&PrayerName::Maghrib],
            "1,2,6-9"
        );
        assert_eq!(
            restored.prayers[&PrayerName::Isha].quran_selection,
            QuranSelection::AsSajdahAndAlMuawwidhat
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
