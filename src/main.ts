type PrayerName = "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
type AudioSourceType = "you_tube" | "local_file" | "stream_link";
type PrayerApiProvider = "awqaf" | "aladhan" | "custom";
type QuranSelection =
  | "recommended"
  | "yaseen"
  | "al_waqiah"
  | "short_surahs"
  | "an_naba"
  | "al_asr"
  | "al_mulk"
  | "last_two_baqarah"
  | "as_sajdah"
  | "al_muawwidhat"
  | "as_sajdah_and_al_muawwidhat";
type QuranPlaybackMode = "standard1" | "standard2" | "time_based" | "surah_based" | "custom";
type QuranTranslationLanguage = "bn" | "en" | "es" | "fr" | "id" | "ru" | "tr" | "zh";

interface PrayerAudioConfig {
  enabled: boolean;
  source_type: AudioSourceType;
  youtube_url: string;
  stream_url: string;
  local_file_path: string;
  fallback_file_path: string;
  quran_selection: QuranSelection;
}

interface AppSettings {
  emirate: string;
  language: "en" | "ar";
  default_audio_prompted: boolean;
  api_provider: PrayerApiProvider;
  api_url: string;
  api_key: string;
  muted: boolean;
  auto_start: boolean;
  output_device: string | null;
  reminder_minutes: number;
  global_fallback_file: string;
  quran_enabled: boolean;
  quran_mode: QuranPlaybackMode;
  quran_country_code: string;
  quran_time_minutes: Record<PrayerName, number>;
  quran_surah_patterns: Record<PrayerName, string>;
  quran_last_fetched_at: string | null;
  prayers: Record<PrayerName, PrayerAudioConfig>;
}

interface DayPrayerTimes {
  date: string;
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

interface PrayerCache {
  emirate: string;
  country_code: string;
  last_synced_at: string | null;
  days: DayPrayerTimes[];
}

interface RadioProvider {
  name: string;
  path: string;
  recommended?: number;
}

interface RadioStation {
  id: string;
  name: string;
  url: string;
  genre: string;
  medium: string;
}

interface RadioScheduleEntry {
  id: string;
  station: RadioStation;
  startTime: string;
  endTime: string;
  enabled: boolean;
}

type RadioDragPayload =
  | { type: "station"; station: RadioStation }
  | { type: "schedule"; sourceDate: string; entryId: string };

interface RadioFadeSettings {
  fadeOutMinutes: number;
  fadeInMinutes: number;
  transitionSeconds: number;
}

interface GitHubRelease {
  tag_name: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
}

interface RadioVolumeRamp {
  from: number;
  to: number;
  startedAt: number;
  durationMs: number;
}

interface ScheduledPrayer {
  key: string;
  at: number;
}

interface GitHubContentEntry {
  name: string;
  path: string;
  type: string;
  size: number;
  download_url: string | null;
}

interface GitHubRepository {
  pushed_at: string;
}

interface FrontendState {
  settings: AppSettings;
  cache: PrayerCache;
  is_playing: boolean;
}

interface AudioOutputDevice {
  name: string;
  is_default: boolean;
}

interface LocationOption {
  value: string;
  label: string;
}

interface QuranSourceInfo {
  source_url: string;
  cache_directory: string;
  last_fetched_at: string | null;
}

interface QuranVerse {
  chapterNumber: number;
  verseNumber: number;
  chapterName: string;
  transliteration: string;
  arabicText: string;
  translation: string;
}

interface TauriGlobal {
  core: {
    invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
  };
  event: {
    listen(event: string, handler: () => void): Promise<() => void>;
  };
}

const DEFAULT_YOUTUBE_URL = "https://www.youtube.com/watch?v=LgSIKWCovKs";
const PRAYERS: PrayerName[] = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const QURAN_OPTIONS: Record<PrayerName, QuranSelection[]> = {
  Fajr: ["recommended", "yaseen", "al_waqiah"],
  Dhuhr: ["recommended", "short_surahs"],
  Asr: ["recommended", "an_naba", "al_asr"],
  Maghrib: ["recommended", "al_mulk", "last_two_baqarah"],
  Isha: [
    "recommended",
    "al_mulk",
    "as_sajdah",
    "al_muawwidhat",
    "as_sajdah_and_al_muawwidhat",
  ],
};
const STANDARD_QURAN_PATTERNS: Record<
  "standard1" | "standard2",
  Record<PrayerName, Exclude<QuranSelection, "recommended">>
> = {
  standard1: {
    Fajr: "yaseen",
    Dhuhr: "short_surahs",
    Asr: "an_naba",
    Maghrib: "al_mulk",
    Isha: "al_mulk",
  },
  standard2: {
    Fajr: "al_waqiah",
    Dhuhr: "short_surahs",
    Asr: "al_asr",
    Maghrib: "last_two_baqarah",
    Isha: "as_sajdah_and_al_muawwidhat",
  },
};
const REPO_URL = "https://github.com/x1t9/praywithme";
const API_OFFICIAL_URL = "https://api.government.ae";
const ALADHAN_URL = "https://aladhan.com";
const RADIO_REPO_URL = "https://github.com/junguler/m3u-radio-music-playlists";
const QURAN_REPO_URL = "https://github.com/Mohamedd-Ashraf/quran-surah-reciter-audio";
const MULTILINGUAL_QURAN_REPO_URL = "https://github.com/anisafifi/multilingual-quran";
const MULTILINGUAL_QURAN_RAW_URL =
  "https://raw.githubusercontent.com/anisafifi/multilingual-quran/main/quran_";
const CURRENT_APP_VERSION = "0.4.0";
const RELEASES_API_URL = "https://api.github.com/repos/x1t9/praywithme/releases/latest";
const RELEASES_PAGE_URL = "https://github.com/x1t9/praywithme/releases";
const UPDATE_NOTICE_DISMISSED_KEY = "praywithme.update-notice-dismissed-date";
const RADIO_API_URL = "https://api.github.com/repos/junguler/m3u-radio-music-playlists";
const RADIO_STORAGE_KEY = "praywithme.radio.schedule.v1";
const RADIO_WEEK_START_KEY = "praywithme.radio.week-start.v1";
const RADIO_FADE_SETTINGS_KEY = "praywithme.radio.fade-settings.v1";
const DEFAULT_RADIO_FADE_SETTINGS: RadioFadeSettings = {
  fadeOutMinutes: 2,
  fadeInMinutes: 2,
  transitionSeconds: 3,
};
const RECOMMENDED_RADIO_PROVIDERS: Record<string, number> = {
  "live_365": 5,
  "radio.garden": 5,
  "radio.net": 5,
  "tune_in": 5,
  "zeno.fm": 5,
};
const QURAN_COUNTRIES_BY_LANGUAGE: Partial<Record<QuranTranslationLanguage, readonly string[]>> = {
  bn: ["BD"],
  es: [
    "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "ES", "GT", "HN", "MX", "NI", "PA",
    "PE", "PR", "PY", "SV", "UY", "VE",
  ],
  fr: ["BE", "BF", "BJ", "CD", "CF", "CG", "CH", "CI", "CM", "FR", "GA", "GN", "HT", "LU", "MC", "MG", "NE", "SN", "TG"],
  id: ["ID"],
  ru: ["BY", "KG", "KZ", "RU"],
  tr: ["TR"],
  zh: ["CN", "HK", "MO", "SG", "TW"],
};
const QURAN_LANGUAGE_BY_COUNTRY = new Map<string, QuranTranslationLanguage>(
  Object.entries(QURAN_COUNTRIES_BY_LANGUAGE).flatMap(([language, countries]) =>
    (countries ?? []).map((country) => [country, language as QuranTranslationLanguage]),
  ),
);
const TEXT = {
  en: {
    nextPrayer: "Next Prayer",
    stopAdhan: "■ Stop Adhan",
    notify: "Notify:",
    selectArea: "Select area",
    mute: "Mute / Unmute",
    outputTitle: "Audio output device",
    systemDefault: "System default",
    unavailableDevice: (name: string) => `Unavailable: ${name}`,
    defaultDevice: "default",
    sync: "Sync Prayer Times",
    apiSettings: "API & Fallback Settings",
    reminderTitle: "Popup notification before prayer",
    autostartTitle: "Launch automatically on OS startup",
    close: "Close",
    off: "Off",
    custom: "Custom",
    autoStart: "Auto-start",
    about: "About PrayWithMe",
    updateAvailable: "New Update Available",
    gift: "A Gift for the Islamic Brotherhood by x1t9",
    dataProvider: "Data Provider",
    aladhanReference: "Prayer Time Reference",
    radioCredit: "Radio Playlist Repository",
    quranCredit: "Quran Audio Repository",
    quranVerseCredit: "Verse of the Day Source",
    quranVerseTitle: "Verse of the Day",
    showQuranVerse: "Show Verse of the Day",
    hideQuranVerse: "Hide Verse of the Day",
    quranVerseLoading: "Loading verse...",
    quranVerseError: "Could not load the verse. Check your connection and retry.",
    quranVerseRetry: "Retry",
    dataCredit: "Prayer times use the selected API provider. Area options are provided by CountriesNow.",
    lastAccess: "Last Access Time",
    updates: "Updates",
    apiOfficial: "API Official Link",
    settings: "Settings",
    language: "Interface language",
    apiProvider: "API Provider",
    awqafApiProvider: "Awqaf API (By UAE)",
    aladhanApiProvider: "Aladhan (https://aladhan.com)",
    customApiProvider: "Custom",
    apiCustomUrl: "Custom API URL",
    apiCustomUrlPlaceholder: "https://example.com/prayer-times",
    apiKey: "UAE government API key (api.government.ae)",
    apiKeyPlaceholder: "Paste your API key here",
    fallback: "Global Offline Fallback (.mp3 / .wav)",
    downloadAudio: "Default prayer audio",
    downloadAudioButton: "Download MP3s",
    downloadStarted: "Preparing default prayer audio...",
    downloadComplete: "Default prayer MP3s are ready.",
    downloadError: "Could not download default prayer MP3s",
    firstRunPrompt: "Download the default prayer MP3s now? They will be cached next to the executable. If GitHub is unavailable, the bundled audio will be used.",
    skippedDownload: "You can download the MP3s later from Settings.",
    none: "None selected",
    browse: "Browse",
    save: "Save Settings",
    saved: "API & fallback settings saved",
    stop: "Stop Adhan",
    online: "YouTube",
    stream: "Stream Link",
    streamUrlPlaceholder: "https://... direct audio stream URL",
    offline: "Offline Play",
    fallbackButton: "Fallback",
    noAudioDefault: (fileName: string) => `No .mp3 / .wav selected (default: ${fileName})`,
    noAudioFallback: (fileName: string) => `No .mp3 / .wav selected (global fallback: ${fileName})`,
    test: (prayer: string) => `Test ${prayer} Adhan`,
    enable: (prayer: string) => `Enable ${prayer}`,
    quranTitle: "Quran playback",
    quranSource: "Quran audio source",
    quranCacheFolder: "Cached audio folder",
    quranLastFetched: (date: string) => `Last fetched: ${date}`,
    quranNotFetched: "Not yet fetched",
    quranRefresh: "Refresh source",
    quranRefreshInProgress: "Refreshing...",
    quranRefreshComplete: "Quran source refreshed.",
    quranEnabled: "Play Quran automatically after Adhan",
    quranPattern: "Quran playback pattern",
    quranStandard1: "Standard 1",
    quranStandard2: "Standard 2",
    quranTimeBased: "Time-based",
    quranSurahBased: "Surah-based",
    quranCustom: "Custom",
    countryTitle: "Select country",
    countrySearch: "Search countries...",
    countryNoResults: "No matching countries.",
    quranTimeNote: "Maximum recitation length after each prayer, in minutes.",
    quranSurahNote: "Enter surah numbers and ranges for each prayer, such as 1,2,6-9 (up to 20 surahs).",
    quranStandard1Description: "Standard 1 loads these selections below. Change a row to customize the pattern.",
    quranStandard2Description: "Standard 2 loads these selections below. Change a row to customize the pattern.",
    quranRequiresLocal: "Automatic Quran playback requires Offline Play for the Adhan.",
    quranSelections: {
      recommended: "Recommended",
      yaseen: "Surah Yaseen (36)",
      al_waqiah: "Surah Al-Waqiah (56)",
      short_surahs: "Short Surahs (112–114)",
      an_naba: "Surah An-Naba (78)",
      al_asr: "Surah Al-Asr (103)",
      al_mulk: "Surah Al-Mulk (67)",
      last_two_baqarah: "Last two verses of Al-Baqarah (2:285–286)",
      as_sajdah: "Surah As-Sajdah (32)",
      al_muawwidhat: "Al-Mu'awwidhat (112–114)",
      as_sajdah_and_al_muawwidhat: "As-Sajdah + Al-Mu'awwidhat (32, 112–114)",
    },
    emirates: ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"],
  },
  ar: {
    nextPrayer: "الصلاة القادمة",
    stopAdhan: "■ إيقاف الأذان",
    notify: "تنبيه:",
    selectArea: "اختر المنطقة",
    mute: "كتم الصوت / إلغاء الكتم",
    outputTitle: "جهاز إخراج الصوت",
    systemDefault: "مخرج النظام",
    unavailableDevice: (name: string) => `غير متاح: ${name}`,
    defaultDevice: "افتراضي",
    sync: "مزامنة مواقيت الصلاة",
    apiSettings: "إعدادات الواجهة والملفات الاحتياطية",
    reminderTitle: "إشعار منبثق قبل الصلاة",
    autostartTitle: "التشغيل تلقائياً عند بدء النظام",
    close: "إغلاق",
    off: "إيقاف",
    custom: "مخصص",
    autoStart: "التشغيل عند بدء النظام",
    about: "حول PrayWithMe",
    updateAvailable: "يتوفر تحديث جديد",
    gift: "هدية للأخوّة الإسلامية من x1t9",
    dataProvider: "مزود البيانات",
    aladhanReference: "مرجع مواقيت الصلاة",
    radioCredit: "مستودع قوائم تشغيل الراديو",
    quranCredit: "مستودع ملفات القرآن الصوتية",
    quranVerseCredit: "مصدر آية اليوم",
    quranVerseTitle: "آية اليوم",
    showQuranVerse: "إظهار آية اليوم",
    hideQuranVerse: "إخفاء آية اليوم",
    quranVerseLoading: "جارٍ تحميل الآية...",
    quranVerseError: "تعذّر تحميل الآية. تحقق من اتصالك وحاول مجدداً.",
    quranVerseRetry: "إعادة المحاولة",
    dataCredit: "تستخدم مواقيت الصلاة مزود الواجهة المحدد. توفر CountriesNow خيارات المناطق.",
    lastAccess: "آخر مزامنة",
    updates: "التحديثات",
    apiOfficial: "رابط الواجهة الرسمي",
    settings: "الإعدادات",
    language: "لغة الواجهة",
    apiProvider: "مزود الواجهة",
    awqafApiProvider: "واجهة الأوقاف (الإمارات)",
    aladhanApiProvider: "الأذان (https://aladhan.com)",
    customApiProvider: "مخصص",
    apiCustomUrl: "رابط الواجهة المخصص",
    apiCustomUrlPlaceholder: "https://example.com/prayer-times",
    apiKey: "مفتاح واجهة حكومة الإمارات (api.government.ae)",
    apiKeyPlaceholder: "ألصق مفتاح الواجهة هنا",
    fallback: "ملف احتياطي عام دون اتصال (.mp3 / .wav)",
    downloadAudio: "ملفات صوت الصلاة الافتراضية",
    downloadAudioButton: "تنزيل ملفات MP3",
    downloadStarted: "جارٍ تجهيز ملفات الصلاة الافتراضية...",
    downloadComplete: "أصبحت ملفات MP3 الافتراضية جاهزة.",
    downloadError: "تعذر تنزيل ملفات MP3 الافتراضية",
    firstRunPrompt: "هل تريد تنزيل ملفات MP3 الافتراضية للصلاة الآن؟ سيتم حفظها بجانب التطبيق. إذا تعذر الوصول إلى GitHub فسيتم استخدام الملفات المضمنة.",
    skippedDownload: "يمكنك تنزيل ملفات MP3 لاحقاً من الإعدادات.",
    none: "لم يتم الاختيار",
    browse: "استعراض",
    save: "حفظ الإعدادات",
    saved: "تم حفظ إعدادات الواجهة والملفات الاحتياطية",
    stop: "إيقاف الأذان",
    online: "YouTube",
    stream: "رابط بث صوتي",
    streamUrlPlaceholder: "https://... رابط البث الصوتي",
    offline: "تشغيل دون اتصال",
    fallbackButton: "احتياطي",
    noAudioDefault: (fileName: string) => `لم يتم اختيار ملف .mp3 / .wav (الافتراضي: ${fileName})`,
    noAudioFallback: (fileName: string) => `لم يتم اختيار ملف .mp3 / .wav (الاحتياطي العام: ${fileName})`,
    test: (prayer: string) => `اختبار أذان ${prayer}`,
    enable: (prayer: string) => `تفعيل ${prayer}`,
    quranTitle: "تشغيل القرآن",
    quranSource: "مصدر صوت القرآن",
    quranCacheFolder: "مجلد الملفات المخزنة",
    quranLastFetched: (date: string) => `آخر جلب: ${date}`,
    quranNotFetched: "لم يتم الجلب بعد",
    quranRefresh: "تحديث المصدر",
    quranRefreshInProgress: "جارٍ التحديث...",
    quranRefreshComplete: "تم تحديث مصدر القرآن.",
    quranEnabled: "تشغيل القرآن تلقائياً بعد الأذان",
    quranPattern: "نمط تشغيل القرآن",
    quranStandard1: "النمط القياسي 1",
    quranStandard2: "النمط القياسي 2",
    quranTimeBased: "حسب المدة",
    quranSurahBased: "حسب السور",
    quranCustom: "مخصص",
    countryTitle: "اختر الدولة",
    countrySearch: "ابحث عن دولة...",
    countryNoResults: "لا توجد دول مطابقة.",
    quranTimeNote: "الحد الأقصى لمدة التلاوة بعد كل صلاة بالدقائق.",
    quranSurahNote: "أدخل أرقام السور أو نطاقاتها لكل صلاة، مثل 1,2,6-9 (حتى 20 سورة).",
    quranStandard1Description: "يحمّل النمط الأول الاختيارات أدناه. غيّر أي صف لتخصيص النمط.",
    quranStandard2Description: "يحمّل النمط الثاني الاختيارات أدناه. غيّر أي صف لتخصيص النمط.",
    quranRequiresLocal: "يتطلب التشغيل التلقائي للقرآن اختيار التشغيل دون اتصال للأذان.",
    quranSelections: {
      recommended: "الموصى به",
      yaseen: "سورة يس (36)",
      al_waqiah: "سورة الواقعة (56)",
      short_surahs: "سور قصيرة (112–114)",
      an_naba: "سورة النبأ (78)",
      al_asr: "سورة العصر (103)",
      al_mulk: "سورة الملك (67)",
      last_two_baqarah: "آخر آيتين من البقرة (2:285–286)",
      as_sajdah: "سورة السجدة (32)",
      al_muawwidhat: "المعوذات (112–114)",
      as_sajdah_and_al_muawwidhat: "السجدة + المعوذات (32، 112–114)",
    },
    emirates: ["أبوظبي", "دبي", "الشارقة", "عجمان", "أم القيوين", "رأس الخيمة", "الفجيرة"],
  },
} as const;

const PRAYER_AR: Record<PrayerName, string> = {
  Fajr: "الفجر",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

const tauri = (window as unknown as { __TAURI__: TauriGlobal }).__TAURI__;
let appState: FrontendState | null = null;
let countrySelectionRequest = 0;
const locationOptionsByCountry = new Map<string, LocationOption[]>();
const locationErrorsByCountry = new Map<string, string>();
let quranSourceInfo: QuranSourceInfo | null = null;
const quranVersesByLanguage = new Map<QuranTranslationLanguage, QuranVerse[]>();
const quranVerseRequests = new Map<QuranTranslationLanguage, Promise<QuranVerse[]>>();
let dailyVerseLanguage: QuranTranslationLanguage | null = null;
let dailyVerseDate = "";
let radioProviders: RadioProvider[] = [];
let radioStations: RadioStation[] = [];
let selectedRadioStation: RadioStation | null = null;
let selectedRadioDate = localDateKey(new Date());
let radioDragPayload: RadioDragPayload | null = null;
let radioSchedule: Record<string, RadioScheduleEntry[]> = {};
let radioWeekStartDate = "";
let selectedRadioProvider = "";
let radioAudio: HTMLAudioElement | null = null;
let manualRadioStationUrl: string | null = null;
let availableReleaseUrl: string | null = null;
let radioProviderRequest = 0;
let lastScheduledRadioKey = "";
let suppressedRadioScheduleKey = "";
let radioFadeSettings: RadioFadeSettings = { ...DEFAULT_RADIO_FADE_SETTINGS };
let radioVolume = 1;
let radioVolumeRamp: RadioVolumeRamp | null = null;
let radioWasDuckedByAppAudio = false;
let radioResumeAt: number | null = null;
let scheduledPrayerFade: ScheduledPrayer | null = null;
let radioCheckInProgress = false;

function el<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function setStatus(msg: string): void {
  el("status-bar").textContent = msg;
}

function text() {
  return TEXT[appState?.settings.language === "ar" ? "ar" : "en"];
}

function setQuranVerseCardVisible(visible: boolean): void {
  const card = el("quran-verse-card");
  const toggle = el<HTMLButtonElement>("quran-verse-toggle-btn");
  const label = visible ? text().hideQuranVerse : text().showQuranVerse;
  card.classList.toggle("hidden", !visible);
  card.setAttribute("aria-hidden", String(!visible));
  toggle.classList.toggle("active", visible);
  toggle.setAttribute("aria-pressed", String(visible));
  toggle.setAttribute("aria-label", label);
  toggle.title = label;
}

function localizedPrayer(prayer: PrayerName): string {
  return appState?.settings.language === "ar" ? PRAYER_AR[prayer] : prayer;
}

function applyLanguage(): void {
  if (!appState) return;
  const arabic = appState.settings.language === "ar";
  const copy = text();
  document.documentElement.lang = arabic ? "ar" : "en";
  document.documentElement.dir = arabic ? "rtl" : "ltr";
  el("countdown-label").textContent = copy.nextPrayer;
  el("stop-adhan-btn").textContent = copy.stopAdhan;
  el("stop-adhan-btn").setAttribute("title", copy.stop);
  el("notify-label").textContent = copy.notify;
  el("autostart-label").textContent = copy.autoStart;
  el<HTMLSelectElement>("emirate-select").title = copy.selectArea;
  el<HTMLButtonElement>("country-picker-btn").title = copy.countryTitle;
  el<HTMLButtonElement>("country-picker-btn").setAttribute("aria-label", copy.countryTitle);
  el("country-modal-title").textContent = copy.countryTitle;
  el<HTMLInputElement>("country-search").placeholder = copy.countrySearch;
  el<HTMLInputElement>("country-search").setAttribute("aria-label", copy.countrySearch);
  el("mute-btn").setAttribute("title", copy.mute);
  el("sync-btn").setAttribute("title", copy.sync);
  el("api-settings-btn").setAttribute("title", copy.apiSettings);
  el("update-notice-link").textContent = copy.updateAvailable;
  el("update-notice-close").setAttribute("aria-label", copy.close);
  document.querySelectorAll<HTMLElement>(".control-group:not(.output-control)").forEach((label) => {
    label.title = copy.reminderTitle;
  });
  el<HTMLSelectElement>("output-device-select").title = copy.outputTitle;
  el<HTMLSelectElement>("output-device-select").setAttribute("aria-label", copy.outputTitle);
  document.querySelectorAll<HTMLElement>(".autostart-label").forEach((label) => {
    label.title = copy.autostartTitle;
  });
  document.querySelectorAll<HTMLButtonElement>(".close-btn").forEach((button) => {
    button.setAttribute("aria-label", copy.close);
  });
  el("info-modal-title").textContent = copy.about;
  el("credit-gift").textContent = copy.gift;
  el("data-provider-label").textContent = copy.dataProvider;
  el("aladhan-reference-label").textContent = copy.aladhanReference;
  el("radio-credit-label").textContent = copy.radioCredit;
  el("quran-credit-label").textContent = copy.quranCredit;
  el("quran-verse-credit-label").textContent = copy.quranVerseCredit;
  el("quran-verse-title").textContent = copy.quranVerseTitle;
  el("quran-verse-retry").textContent = copy.quranVerseRetry;
  setQuranVerseCardVisible(el<HTMLButtonElement>("quran-verse-toggle-btn").getAttribute("aria-pressed") === "true");
  el("last-access-label").textContent = copy.lastAccess;
  el("updates-label").textContent = copy.updates;
  el("api-official-label").textContent = copy.apiOfficial;
  el("api-modal-title").textContent = copy.settings;
  el("language-label").textContent = copy.language;
  el("api-url-label").textContent = copy.apiProvider;
  el("api-custom-url-label").textContent = copy.apiCustomUrl;
  el("api-key-label").textContent = copy.apiKey;
  el("global-fallback-label").textContent = copy.fallback;
  el("quran-modal-title").textContent = copy.quranTitle;
  el("quran-btn").setAttribute("title", copy.quranTitle);
  el("quran-btn").setAttribute("aria-label", copy.quranTitle);
  el("quran-title-btn").setAttribute("title", copy.quranTitle);
  el("quran-title-btn").setAttribute("aria-label", copy.quranTitle);
  el("quran-source-link").textContent = copy.quranSource;
  el("quran-cache-label").textContent = copy.quranCacheFolder;
  el("quran-enabled-label").textContent = copy.quranEnabled;
  el("quran-enabled-toggle").setAttribute("title", copy.quranRequiresLocal);
  el("quran-refresh-btn").textContent = copy.quranRefresh;
  el("quran-mode-select").previousElementSibling!.textContent = copy.quranPattern;
  el("download-audio-label").textContent = copy.downloadAudio;
  el("download-default-audio").textContent = copy.downloadAudioButton;
  el("save-api-settings").textContent = copy.save;
  el("pick-global-fallback").textContent = copy.browse;
  el<HTMLInputElement>("api-key-input").placeholder = copy.apiKeyPlaceholder;
  el<HTMLInputElement>("api-custom-url-input").placeholder = copy.apiCustomUrlPlaceholder;
  el<HTMLSelectElement>("api-provider-select")
    .querySelectorAll<HTMLOptionElement>("option")
    .forEach((option) => {
      const optionLabels: Record<PrayerApiProvider, string> = {
        awqaf: copy.awqafApiProvider,
        aladhan: copy.aladhanApiProvider,
        custom: copy.customApiProvider,
      };
      option.textContent = optionLabels[option.value as PrayerApiProvider];
    });
  el("repo-link").textContent = REPO_URL;
  el<HTMLSelectElement>("language-select").value = arabic ? "ar" : "en";
  el<HTMLSelectElement>("language-select").querySelector('option[value="en"]')!.textContent =
    arabic ? "الإنجليزية" : "English";
  el<HTMLSelectElement>("language-select").querySelector('option[value="ar"]')!.textContent =
    arabic ? "العربية" : "Arabic";
  const reminder = el<HTMLSelectElement>("reminder-select");
  reminder.querySelector('option[value="0"]')!.textContent = copy.off;
  reminder.querySelector('option[value="custom"]')!.textContent = copy.custom;
  el("info-btn").setAttribute("aria-label", copy.about);
  el("info-btn").setAttribute("data-tooltip", copy.gift);
  el("prayers-list").setAttribute("aria-label", arabic ? "الصلوات اليومية" : "Daily Prayers");
  el("data-provider-label").nextElementSibling!.innerHTML = copy.dataCredit;
}

function fileBasename(path: string): string {
  if (!path) return "None";
  const parts = path.split(/[\\/]/);
  return parts[parts.length - 1] || path;
}

function defaultPrayerAudioFilename(prayer: PrayerName): string {
  return prayer === "Fajr" ? "fajr.mp3" : "dhuhr-asr-maghrib-isha.mp3";
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function quranLanguageForCountry(countryCode: string): QuranTranslationLanguage {
  return QURAN_LANGUAGE_BY_COUNTRY.get(countryCode.toUpperCase()) ?? "en";
}

function objectRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function positiveInteger(value: unknown): number | undefined {
  const parsed = typeof value === "number"
    ? value
    : typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function nonEmptyString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return undefined;
}

function parseQuranVerses(value: unknown, language: QuranTranslationLanguage): QuranVerse[] {
  if (!Array.isArray(value)) {
    throw new Error("The Quran data file has an invalid format.");
  }

  const verses: QuranVerse[] = [];
  for (const item of value) {
    const chapter = objectRecord(item);
    if (!chapter) continue;

    const nestedVerses = Array.isArray(chapter.verses) ? chapter.verses : undefined;
    const chapterId = typeof chapter.id === "string" ? /^(\d+):(\d+)$/.exec(chapter.id) : null;
    const chapterNumber = positiveInteger(chapter.chapter_number)
      ?? positiveInteger(chapter.id)
      ?? (chapterId ? Number(chapterId[1]) : undefined);
    const verseRows = nestedVerses ?? [chapter];

    for (const row of verseRows) {
      const verse = objectRecord(row);
      if (!verse) continue;
      const verseId = typeof verse.id === "string" ? /^(\d+):(\d+)$/.exec(verse.id) : null;
      const resolvedChapterNumber = positiveInteger(verse.chapter_number)
        ?? chapterNumber
        ?? (verseId ? Number(verseId[1]) : undefined);
      const verseNumber = positiveInteger(verse.verse_number)
        ?? positiveInteger(verse.id)
        ?? (verseId ? Number(verseId[2]) : undefined);
      const arabicText = nonEmptyString(verse.text_ar, verse.text);
      const translation = nonEmptyString(verse[`text_${language}`], verse.translation);
      if (!resolvedChapterNumber || !verseNumber || !arabicText || !translation) continue;

      const chapterName = nonEmptyString(
        verse.chapter_name,
        chapter.name,
        `Surah ${resolvedChapterNumber}`,
      ) ?? `Surah ${resolvedChapterNumber}`;
      const transliteration = nonEmptyString(
        verse.transliteration,
        chapter.transliteration,
        chapter.translation,
        chapterName,
      ) ?? chapterName;
      verses.push({
        chapterNumber: resolvedChapterNumber,
        verseNumber,
        chapterName,
        transliteration,
        arabicText,
        translation,
      });
    }
  }

  if (verses.length === 0) {
    throw new Error("The Quran data file contains no usable verses.");
  }
  return verses;
}

function fetchQuranVerses(language: QuranTranslationLanguage): Promise<QuranVerse[]> {
  const cached = quranVersesByLanguage.get(language);
  if (cached) return Promise.resolve(cached);
  const pending = quranVerseRequests.get(language);
  if (pending) return pending;

  const request = fetch(`${MULTILINGUAL_QURAN_RAW_URL}${language}.json`)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Quran data request failed (${response.status} ${response.statusText}).`);
      }
      return response.json() as Promise<unknown>;
    })
    .then((data) => {
      const verses = parseQuranVerses(data, language);
      quranVersesByLanguage.set(language, verses);
      return verses;
    });
  quranVerseRequests.set(language, request);
  void request.catch(() => {
    if (quranVerseRequests.get(language) === request) {
      quranVerseRequests.delete(language);
    }
  });
  return request;
}

function dailyVerseIndex(date: string, language: QuranTranslationLanguage, count: number): number {
  const hash = (value: string): number => {
    let result = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      result = Math.imul(result ^ value.charCodeAt(index), 16777619);
    }
    return result >>> 0;
  };
  const [year, month, day] = date.split("-").map(Number);
  const yesterday = new Date(year, month - 1, day - 1);
  const yesterdayKey = [
    yesterday.getFullYear(),
    String(yesterday.getMonth() + 1).padStart(2, "0"),
    String(yesterday.getDate()).padStart(2, "0"),
  ].join("-");
  const selected = hash(`${date}:${language}`) % count;
  const previous = hash(`${yesterdayKey}:${language}`) % count;
  return selected === previous ? (selected + 1) % count : selected;
}

function renderDailyVerse(): void {
  if (!appState) return;
  const language = quranLanguageForCountry(appState.settings.quran_country_code);
  const date = todayIso();
  const copy = text();
  if (language !== dailyVerseLanguage) {
    dailyVerseLanguage = language;
    dailyVerseDate = "";
  }

  const verses = quranVersesByLanguage.get(language);
  if (!verses) {
    el("quran-verse-content").classList.add("hidden");
    el("quran-verse-status").textContent = copy.quranVerseLoading;
    el("quran-verse-status").classList.remove("hidden");
    el("quran-verse-retry").classList.add("hidden");
    void fetchQuranVerses(language)
      .then(() => {
        if (appState && quranLanguageForCountry(appState.settings.quran_country_code) === language) {
          dailyVerseDate = "";
          renderDailyVerse();
        }
      })
      .catch((error: unknown) => {
        if (!appState || quranLanguageForCountry(appState.settings.quran_country_code) !== language) return;
        el("quran-verse-status").textContent = `${text().quranVerseError} ${String(error)}`;
        el("quran-verse-retry").classList.remove("hidden");
      });
    return;
  }

  if (dailyVerseDate === date) return;
  const verse = verses[dailyVerseIndex(date, language, verses.length)];
  el("quran-verse-arabic").textContent = verse.arabicText;
  const translation = el("quran-verse-translation");
  translation.textContent = verse.translation;
  translation.lang = language;
  translation.dir = "ltr";
  el("quran-verse-reference").textContent = appState.settings.language === "ar"
    ? `سورة ${verse.chapterName} · ${verse.chapterNumber}:${verse.verseNumber}`
    : `${verse.transliteration} · ${verse.chapterNumber}:${verse.verseNumber}`;
  el("quran-verse-status").classList.add("hidden");
  el("quran-verse-retry").classList.add("hidden");
  el("quran-verse-content").classList.remove("hidden");
  dailyVerseDate = date;
}

function getTodayTimes(): DayPrayerTimes | undefined {
  if (!appState) return undefined;
  const { settings, cache } = appState;
  if (cache.emirate && cache.emirate !== settings.emirate) return undefined;
  if (cache.country_code && cache.country_code !== settings.quran_country_code) return undefined;
  if (!cache.country_code && settings.quran_country_code !== "AE") return undefined;
  const today = todayIso();
  return cache.days.find((d) => d.date === today) ?? cache.days[0];
}

function timeForPrayer(day: DayPrayerTimes | undefined, prayer: PrayerName): string {
  if (!day) return "--:--";
  switch (prayer) {
    case "Fajr": return day.fajr;
    case "Dhuhr": return day.dhuhr;
    case "Asr": return day.asr;
    case "Maghrib": return day.maghrib;
    case "Isha": return day.isha;
  }
}

function computeNextPrayer(day: DayPrayerTimes | undefined): {
  name: PrayerName;
  time: string;
  secondsLeft: number;
} | null {
  if (!day) return null;
  const now = new Date();

  for (const p of PRAYERS) {
    const hhmm = timeForPrayer(day, p);
    const [h, m] = hhmm.split(":").map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) continue;
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0);
    const diff = Math.floor((target.getTime() - now.getTime()) / 1000);
    if (diff > 0) {
      return { name: p, time: hhmm, secondsLeft: diff };
    }
  }

  // After Isha: count down to tomorrow's Fajr
  const [fh, fm] = day.fajr.split(":").map(Number);
  if (!Number.isNaN(fh) && !Number.isNaN(fm)) {
    const tomorrowFajr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, fh, fm, 0);
    const diff = Math.floor((tomorrowFajr.getTime() - now.getTime()) / 1000);
    return { name: "Fajr", time: day.fajr, secondsLeft: Math.max(0, diff) };
  }
  return null;
}

function formatCountdown(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function updateCountdown(): void {
  const day = getTodayTimes();
  const next = computeNextPrayer(day);
  if (!next) {
    el("next-prayer-name").textContent = "--";
    el("next-prayer-at").textContent = "--:--";
    el("countdown-timer").textContent = "--:--:--";
    return;
  }
  el("next-prayer-name").textContent = localizedPrayer(next.name);
  el("next-prayer-at").textContent = next.time;
  el("countdown-timer").textContent = formatCountdown(next.secondsLeft);
}

async function saveSettings(nextSettings: AppSettings): Promise<void> {
  try {
    appState = await tauri.core.invoke<FrontendState>("update_settings", {
      newSettings: nextSettings,
    });
    render();
  } catch (err) {
    render();
    setStatus(`Save error: ${String(err)}`);
  }
}

async function downloadDefaultAudio(): Promise<void> {
  setStatus(text().downloadStarted);
  try {
    const message = await tauri.core.invoke<string>("download_default_audio");
    setStatus(`${text().downloadComplete} ${message}`);
  } catch (err) {
    setStatus(`${text().downloadError}: ${String(err)}`);
  }
}

function renderPrayers(): void {
  if (!appState) return;
  const list = el("prayers-list");
  const day = getTodayTimes();
  const next = computeNextPrayer(day);
  list.innerHTML = "";

  for (const prayer of PRAYERS) {
    const cfg = appState.settings.prayers[prayer];
    const card = document.createElement("div");
    card.className = `prayer-card${next?.name === prayer ? " is-next" : ""}`;

    // Top row: checkbox + name + time + source selector + test/stop buttons
    const top = document.createElement("div");
    top.className = "prayer-top";

    const left = document.createElement("div");
    left.className = "prayer-left";

    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = cfg.enabled;
    toggle.title = text().enable(localizedPrayer(prayer));
    toggle.addEventListener("change", () => {
      if (!appState) return;
      appState.settings.prayers[prayer].enabled = toggle.checked;
      void saveSettings(appState.settings);
    });

    const nameSpan = document.createElement("span");
    nameSpan.className = "prayer-name";
    nameSpan.textContent = localizedPrayer(prayer);

    const timeSpan = document.createElement("span");
    timeSpan.className = "prayer-time";
    timeSpan.textContent = timeForPrayer(day, prayer);

    left.append(toggle, nameSpan, timeSpan);

    const controls = document.createElement("div");
    controls.className = "prayer-controls";

    const sourceSelect = document.createElement("select");
    sourceSelect.className = "source-select";
    sourceSelect.innerHTML = `
      <option value="local_file">${text().offline}</option>
      <option value="you_tube">${text().online}</option>
      <option value="stream_link">${text().stream}</option>
    `;
    sourceSelect.value = cfg.source_type;
    sourceSelect.addEventListener("change", () => {
      if (!appState) return;
      appState.settings.prayers[prayer].source_type = sourceSelect.value as AudioSourceType;
      void saveSettings(appState.settings);
    });

    const testBtn = document.createElement("button");
    testBtn.className = "mini-action-btn";
    testBtn.textContent = "▶";
    testBtn.title = text().test(localizedPrayer(prayer));
    testBtn.addEventListener("click", async () => {
      setStatus(appState?.settings.language === "ar"
        ? `جارٍ اختبار أذان ${localizedPrayer(prayer)}...`
        : `Testing ${prayer} Adhan...`);
      try {
        const msg = await tauri.core.invoke<string>("test_play_prayer", { prayer });
        setStatus(msg);
      } catch (err) {
        setStatus(String(err));
      }
    });

    const stopBtn = document.createElement("button");
    stopBtn.className = "mini-action-btn";
    stopBtn.textContent = "■";
    stopBtn.title = text().stop;
    stopBtn.addEventListener("click", async () => {
      await tauri.core.invoke("stop_adhan");
      setStatus(text().stop);
    });

    controls.append(sourceSelect, testBtn, stopBtn);
    top.append(left, controls);

    // Bottom row: online URL + fallback picker OR local file picker
    const bottom = document.createElement("div");
    bottom.className = "prayer-bottom";

    if (cfg.source_type !== "local_file") {
      const isStreamLink = cfg.source_type === "stream_link";
      const sourceUrlInput = document.createElement("input");
      sourceUrlInput.type = isStreamLink ? "url" : "text";
      sourceUrlInput.className = "yt-input";
      sourceUrlInput.placeholder = isStreamLink ? text().streamUrlPlaceholder : DEFAULT_YOUTUBE_URL;
      sourceUrlInput.value = isStreamLink
        ? cfg.stream_url
        : cfg.youtube_url || DEFAULT_YOUTUBE_URL;
      sourceUrlInput.addEventListener("change", () => {
        if (!appState) return;
        const value = sourceUrlInput.value.trim();
        if (isStreamLink) {
          appState.settings.prayers[prayer].stream_url = value;
        } else {
          appState.settings.prayers[prayer].youtube_url = value || DEFAULT_YOUTUBE_URL;
        }
        void saveSettings(appState.settings);
      });

      const fbBtn = document.createElement("button");
      fbBtn.className = "small-btn";
      fbBtn.textContent = cfg.fallback_file_path ? `FB: ${fileBasename(cfg.fallback_file_path)}` : text().fallbackButton;
      fbBtn.title = cfg.fallback_file_path
        ? (appState.settings.language === "ar"
          ? `ملف احتياطي دون اتصال: ${cfg.fallback_file_path}`
          : `Offline fallback: ${cfg.fallback_file_path}`)
        : (appState.settings.language === "ar"
          ? "تعيين ملف احتياطي محلي .mp3/.wav"
          : "Set offline local .mp3/.wav fallback");
      fbBtn.addEventListener("click", async () => {
        const picked = await tauri.core.invoke<string | null>("pick_audio_file");
        if (picked && appState) {
          appState.settings.prayers[prayer].fallback_file_path = picked;
          await saveSettings(appState.settings);
        }
      });

      bottom.append(sourceUrlInput, fbBtn);
    } else {
      const fileChip = document.createElement("span");
      fileChip.className = "file-chip";
      const globalFallback = appState.settings.global_fallback_file;
      fileChip.textContent = cfg.local_file_path
        ? fileBasename(cfg.local_file_path)
        : globalFallback
          ? text().noAudioFallback(fileBasename(globalFallback))
          : text().noAudioDefault(defaultPrayerAudioFilename(prayer));
      fileChip.title = cfg.local_file_path || globalFallback || `Default audio: ${defaultPrayerAudioFilename(prayer)}`;

      const pickBtn = document.createElement("button");
      pickBtn.className = "small-btn";
      pickBtn.textContent = text().browse;
      pickBtn.addEventListener("click", async () => {
        const picked = await tauri.core.invoke<string | null>("pick_audio_file");
        if (picked && appState) {
          appState.settings.prayers[prayer].local_file_path = picked;
          await saveSettings(appState.settings);
        }
      });

      bottom.append(fileChip, pickBtn);
    }

    card.append(top, bottom);
    list.append(card);
  }
}

let outputDevices: AudioOutputDevice[] = [];

function renderOutputDevices(): void {
  if (!appState) return;
  const select = el<HTMLSelectElement>("output-device-select");
  const selected = appState.settings.output_device ?? "";
  select.replaceChildren();

  const systemDefault = document.createElement("option");
  systemDefault.value = "";
  systemDefault.textContent = text().systemDefault;
  select.append(systemDefault);

  if (selected && !outputDevices.some((device) => device.name === selected)) {
    const unavailable = document.createElement("option");
    unavailable.value = selected;
    unavailable.textContent = text().unavailableDevice(selected);
    select.append(unavailable);
  }

  for (const device of outputDevices) {
    const option = document.createElement("option");
    option.value = device.name;
    option.textContent = device.is_default
      ? `${device.name} (${text().defaultDevice})`
      : device.name;
    select.append(option);
  }

  select.value = selected;
}

function countryName(code: string, language = appState?.settings.language ?? "en"): string {
  const countryCode = /^[A-Z]{2}$/.test(code) ? code : "AE";
  const locale = language === "ar" ? "ar" : "en";
  return new Intl.DisplayNames([locale], { type: "region" }).of(countryCode) ?? countryCode;
}

function countryFlag(code: string): string {
  const normalized = /^[A-Z]{2}$/.test(code) ? code : "AE";
  return String.fromCodePoint(
    ...Array.from(normalized, (letter) => letter.charCodeAt(0) + 127397),
  );
}

const UAE_LOCATIONS = [
  "Abu Dhabi",
  "Dubai",
  "Sharjah",
  "Ajman",
  "Umm Al Quwain",
  "Ras Al Khaimah",
  "Fujairah",
];

async function loadLocationOptions(countryCode: string): Promise<LocationOption[]> {
  if (countryCode === "AE") {
    return UAE_LOCATIONS.map((name) => ({ value: name, label: name }));
  }

  const country = countryName(countryCode, "en");
  const options = await tauri.core.invoke<LocationOption[]>("list_country_areas", {
    countryName: country,
  });
  if (!Array.isArray(options)) {
    throw new Error(`Area lookup returned invalid data for ${country}.`);
  }
  const validOptions = options.filter((option) =>
    typeof option?.value === "string"
      && option.value.trim().length > 0
      && typeof option.label === "string"
      && option.label.trim().length > 0,
  );
  if (validOptions.length === 0) {
    throw new Error(`No areas were found for ${country}.`);
  }
  return validOptions;
}

function renderLocationOptions(): void {
  if (!appState) return;
  const countryCode = /^[A-Z]{2}$/.test(appState.settings.quran_country_code ?? "")
    ? appState.settings.quran_country_code
    : "AE";
  const select = el<HTMLSelectElement>("emirate-select");
  const options = countryCode === "AE"
    ? UAE_LOCATIONS.map((value, index) => ({
      value,
      label: text().emirates[index] ?? value,
    }))
    : locationOptionsByCountry.get(countryCode) ?? [];
  select.title = countryCode === "AE"
    ? text().selectArea
    : `${text().selectArea}: ${countryName(countryCode)}`;
  select.replaceChildren();

  if (options.length === 0) {
    const loading = document.createElement("option");
    loading.value = "";
    loading.textContent = locationErrorsByCountry.get(countryCode)
      ?? `Loading areas for ${countryName(countryCode)}...`;
    loading.disabled = true;
    select.append(loading);
    select.disabled = true;
    return;
  }

  const selected = options.some(({ value }) => value === appState?.settings.emirate)
    ? appState.settings.emirate
    : options[0].value;
  for (const location of options) {
    const option = document.createElement("option");
    option.value = location.value;
    option.textContent = location.label;
    select.append(option);
  }
  select.disabled = false;
  select.value = selected;
}

async function loadCurrentCountryLocations(): Promise<void> {
  if (!appState) return;
  const countryCode = appState.settings.quran_country_code || "AE";
  if (countryCode === "AE" || locationOptionsByCountry.has(countryCode)) {
    renderLocationOptions();
    return;
  }

  try {
    const options = await loadLocationOptions(countryCode);
    if (!appState || appState.settings.quran_country_code !== countryCode) return;
    locationOptionsByCountry.set(countryCode, options);
    locationErrorsByCountry.delete(countryCode);
    renderLocationOptions();
    if (!options.some(({ value }) => value === appState?.settings.emirate)) {
      await saveSettings({ ...appState.settings, emirate: options[0].value });
    }
  } catch (error) {
    if (appState?.settings.quran_country_code === countryCode) {
      const message = `Could not load areas for ${countryName(countryCode)}: ${String(error)}`;
      locationErrorsByCountry.set(countryCode, message);
      renderLocationOptions();
      setStatus(message);
    }
  }
}

function renderCountrySettings(): void {
  if (!appState) return;
  const countryCode = /^[A-Z]{2}$/.test(appState.settings.quran_country_code ?? "")
    ? appState.settings.quran_country_code
    : "AE";
  const flagButton = el<HTMLButtonElement>("country-picker-btn");
  const name = countryName(countryCode, appState.settings.language);
  flagButton.title = name;
  flagButton.setAttribute("aria-label", `${text().countryTitle}: ${name}`);

  renderCountryFlag(countryCode);
}

function renderCountryFlag(countryCode: string): void {
  const image = el<HTMLImageElement>("country-flag-image");
  const fallback = el<HTMLSpanElement>("country-flag-fallback");
  fallback.textContent = countryFlag(countryCode);
  if (image.dataset.countryCode === countryCode) return;

  image.dataset.countryCode = countryCode;
  image.classList.add("hidden");
  fallback.classList.remove("hidden");
  image.onload = () => {
    if (image.dataset.countryCode === countryCode) {
      image.classList.remove("hidden");
      fallback.classList.add("hidden");
    }
  };
  image.onerror = () => {
    if (image.dataset.countryCode === countryCode) {
      image.classList.add("hidden");
      fallback.classList.remove("hidden");
    }
  };
  image.src = `https://flagcdn.com/w40/${countryCode.toLowerCase()}.png`;
}

function renderCountryList(): void {
  const list = el<HTMLDivElement>("country-list");
  const query = el<HTMLInputElement>("country-search").value.trim().toLocaleLowerCase();
  const language = appState?.settings.language ?? "en";
  const countries = Array.from({ length: 26 * 26 }, (_, index) => {
    const code = String.fromCharCode(65 + Math.floor(index / 26), 65 + index % 26);
    return { code, name: countryName(code, language) };
  })
    .filter(({ code, name }) => name !== code)
    .filter(({ code, name }) =>
      !query
      || code.toLocaleLowerCase().includes(query)
      || name.toLocaleLowerCase().includes(query),
    )
    .sort((a, b) => a.name.localeCompare(b.name));

  list.replaceChildren();
  if (countries.length === 0) {
    el("country-list-status").textContent = text().countryNoResults;
    return;
  }
  el("country-list-status").textContent = "";

  for (const country of countries) {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "country-option";
    option.setAttribute("role", "option");
    option.setAttribute(
      "aria-selected",
      String(country.code === appState?.settings.quran_country_code),
    );
    option.textContent = `${countryFlag(country.code)}  ${country.name}`;
    option.addEventListener("click", () => {
      void selectCountry(country.code);
    });
    list.append(option);
  }
}

function openCountryPicker(): void {
  el("country-modal").classList.remove("hidden");
  el<HTMLInputElement>("country-search").value = "";
  el("country-list-status").textContent = "";
  renderCountryList();
  el<HTMLInputElement>("country-search").focus();
}

async function selectCountry(countryCode: string): Promise<void> {
  if (!appState) return;
  const requestId = ++countrySelectionRequest;
  renderCountryFlag(countryCode);
  let options: LocationOption[];
  try {
    setStatus(`Loading available areas for ${countryName(countryCode)}...`);
    options = locationOptionsByCountry.get(countryCode) ?? await loadLocationOptions(countryCode);
    locationOptionsByCountry.set(countryCode, options);
    locationErrorsByCountry.delete(countryCode);
  } catch (error) {
    if (requestId !== countrySelectionRequest) return;
    renderCountrySettings();
    setStatus(`Could not load areas for ${countryName(countryCode)}: ${String(error)}`);
    return;
  }

  if (requestId !== countrySelectionRequest || !appState) return;
  const selectedArea = countryCode === appState.settings.quran_country_code
    && options.some(({ value }) => value === appState?.settings.emirate)
    ? appState.settings.emirate
    : options[0].value;
  const apiProvider: PrayerApiProvider = appState.settings.api_provider === "custom"
    ? "custom"
    : countryCode === "AE" ? "awqaf" : "aladhan";
  const nextSettings = {
    ...appState.settings,
    quran_country_code: countryCode,
    emirate: selectedArea,
    api_provider: apiProvider,
  };
  el("country-modal").classList.add("hidden");
  await saveSettings(nextSettings);
}

async function refreshOutputDevices(): Promise<void> {
  try {
    const devices = await tauri.core.invoke<AudioOutputDevice[]>("list_output_devices");
    if (JSON.stringify(devices) !== JSON.stringify(outputDevices)) {
      outputDevices = devices;
      renderOutputDevices();
    }
  } catch (err) {
    setStatus(`Audio device error: ${String(err)}`);
  }
}

function localizedQuranMode(mode: QuranPlaybackMode): string {
  switch (mode) {
    case "standard1": return text().quranStandard1;
    case "standard2": return text().quranStandard2;
    case "time_based": return text().quranTimeBased;
    case "surah_based": return text().quranSurahBased;
    case "custom": return text().quranCustom;
  }
}

function renderQuranSettings(): void {
  if (!appState) return;
  const { settings } = appState;
  const modeSelect = el<HTMLSelectElement>("quran-mode-select");
  modeSelect.value = settings.quran_mode;
  modeSelect.querySelectorAll<HTMLOptionElement>("option").forEach((option) => {
    option.textContent = localizedQuranMode(option.value as QuranPlaybackMode);
  });
  el<HTMLInputElement>("quran-enabled-toggle").checked = settings.quran_enabled;
  el("quran-local-warning").textContent = text().quranRequiresLocal;
  el("quran-local-warning").classList.toggle(
    "hidden",
    PRAYERS.every((prayer) => settings.prayers[prayer].source_type !== "you_tube"),
  );
  el("quran-source-link").setAttribute("title", quranSourceInfo?.source_url ?? "");
  el("quran-cache-location").textContent =
    quranSourceInfo?.cache_directory ?? (settings.language === "ar" ? "جارٍ التحميل..." : "Loading...");
  const lastFetched = settings.quran_last_fetched_at ?? quranSourceInfo?.last_fetched_at;
  el("quran-last-fetched").textContent = lastFetched
    ? text().quranLastFetched(lastFetched)
    : `${text().quranLastFetched(text().quranNotFetched)}`;

  const content = el("quran-mode-settings");
  content.replaceChildren();
  if (settings.quran_mode === "standard1" || settings.quran_mode === "standard2") {
    const description = document.createElement("p");
    description.className = "quran-pattern-note";
    description.textContent = settings.quran_mode === "standard1"
      ? text().quranStandard1Description
      : text().quranStandard2Description;
    content.append(description);
    const pattern = STANDARD_QURAN_PATTERNS[settings.quran_mode];
    for (const prayer of PRAYERS) {
      const row = createQuranPrayerRow(prayer);
      const select = createQuranSelectionSelect(prayer, pattern[prayer]);
      select.addEventListener("change", () => {
        if (!appState) return;
        const selected = select.value as QuranSelection;
        for (const patternPrayer of PRAYERS) {
          appState.settings.prayers[patternPrayer].quran_selection =
            pattern[patternPrayer];
          appState.settings.quran_surah_patterns[patternPrayer] =
            quranSelectionPattern(patternPrayer, pattern[patternPrayer]);
        }
        appState.settings.prayers[prayer].quran_selection = selected;
        appState.settings.quran_surah_patterns[prayer] =
          quranSelectionPattern(prayer, selected);
        appState.settings.quran_mode = "custom";
        void saveSettings(appState.settings);
      });
      row.append(select);
      content.append(row);
    }
    return;
  }

  if (settings.quran_mode === "time_based") {
    settings.quran_mode = "custom";
    void saveSettings(settings);
  }

  if (settings.quran_mode === "surah_based") {
    settings.quran_mode = "custom";
    void saveSettings(settings);
  }

  if (settings.quran_mode === "custom") {
    const note = document.createElement("p");
    note.className = "quran-pattern-note";
    note.textContent = "Surahs: 1,2,6-9 or all. Minutes: 0 plays until all selected surahs finish.";
    content.append(note);
  }

  for (const prayer of PRAYERS) {
    const row = createQuranPrayerRow(prayer);
    if (settings.quran_mode === "custom") {
      row.classList.add("quran-custom-row");
      const surahInput = document.createElement("input");
      surahInput.type = "text";
      surahInput.placeholder = "1,2,6-9 or all";
      surahInput.value = settings.quran_surah_patterns[prayer] ?? "";
      surahInput.setAttribute("aria-label", `${localizedPrayer(prayer)} surah pattern`);
      surahInput.addEventListener("change", () => {
        if (!appState) return;
        const error = validateSurahPattern(surahInput.value);
        if (error) {
          setStatus(error);
          surahInput.focus();
          return;
        }
        appState.settings.quran_surah_patterns[prayer] = surahInput.value.trim();
        void saveSettings(appState.settings);
      });

      const timeInput = document.createElement("input");
      timeInput.className = "quran-time-input";
      timeInput.type = "number";
      timeInput.min = "0";
      timeInput.max = "120";
      timeInput.value = String(settings.quran_time_minutes[prayer] ?? 0);
      timeInput.setAttribute("aria-label", `${localizedPrayer(prayer)} duration in minutes`);
      timeInput.addEventListener("change", () => {
        if (!appState) return;
        const minutes = Math.max(0, Math.min(120, Number(timeInput.value) || 0));
        timeInput.value = String(minutes);
        appState.settings.quran_time_minutes[prayer] = minutes;
        void saveSettings(appState.settings);
      });
      row.append(surahInput, timeInput);
      content.append(row);
      continue;
    }

    const select = createQuranSelectionSelect(
      prayer,
      settings.prayers[prayer].quran_selection,
    );
    select.addEventListener("change", () => {
      if (!appState) return;
      appState.settings.prayers[prayer].quran_selection = select.value as QuranSelection;
      void saveSettings(appState.settings);
    });
    row.append(select);
    content.append(row);
  }
}

function createQuranSelectionSelect(
  prayer: PrayerName,
  selection: QuranSelection,
): HTMLSelectElement {
  const select = document.createElement("select");
  select.setAttribute("aria-label", `${localizedPrayer(prayer)} Quran selection`);
  for (const optionSelection of QURAN_OPTIONS[prayer]) {
    const option = document.createElement("option");
    option.value = optionSelection;
    option.textContent = text().quranSelections[optionSelection];
    select.append(option);
  }
  select.value = selection;
  return select;
}

function createQuranPrayerRow(prayer: PrayerName): HTMLDivElement {
  const row = document.createElement("div");
  row.className = "quran-prayer-row";
  const name = document.createElement("span");
  name.className = "quran-prayer-name";
  name.textContent = localizedPrayer(prayer);
  row.append(name);
  return row;
}

function validateSurahPattern(pattern: string): string | null {
  if (pattern.trim().toLowerCase() === "all") return null;
  const entries = pattern.split(",").map((item) => item.trim()).filter(Boolean);
  if (entries.length === 0) return text().quranSurahNote;
  let count = 0;
  for (const entry of entries) {
    const match = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(entry);
    if (!match) return `Invalid surah pattern "${entry}". Use entries such as 1,2,6-9.`;
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    if (first < 1 || last > 114 || first > last) {
      return `Invalid surah range "${entry}". Use ascending surah numbers from 1 to 114.`;
    }
    count += last - first + 1;
    if (count > 20) return "Choose up to 20 surahs per prayer.";
  }
  return null;
}

function quranSelectionPattern(
  prayer: PrayerName,
  selection: QuranSelection,
): string {
  switch (selection) {
    case "yaseen": return "36";
    case "al_waqiah": return "56";
    case "short_surahs": return "112-114";
    case "an_naba": return "78";
    case "al_asr": return "103";
    case "al_mulk": return "67";
    case "last_two_baqarah": return "2";
    case "as_sajdah": return "32";
    case "al_muawwidhat": return "112-114";
    case "as_sajdah_and_al_muawwidhat": return "32,112-114";
    case "recommended":
      return { Fajr: "36", Dhuhr: "112-114", Asr: "78", Maghrib: "67", Isha: "67" }[prayer];
  }
}

async function openQuranSettings(): Promise<void> {
  el("quran-modal").classList.remove("hidden");
  el("quran-source-status").textContent = "";
  try {
    quranSourceInfo = await tauri.core.invoke<QuranSourceInfo>("get_quran_source_info");
    renderQuranSettings();
  } catch (error) {
    const message = `Could not load Quran source information: ${String(error)}`;
    el("quran-source-status").textContent = message;
    setStatus(message);
  }
}

async function refreshQuranSource(): Promise<void> {
  const button = el<HTMLButtonElement>("quran-refresh-btn");
  button.disabled = true;
  button.textContent = text().quranRefreshInProgress;
  el("quran-source-status").textContent = text().quranRefreshInProgress;
  try {
    appState = await tauri.core.invoke<FrontendState>("refresh_quran_source");
    quranSourceInfo = await tauri.core.invoke<QuranSourceInfo>("get_quran_source_info");
    render();
    el("quran-source-status").textContent = text().quranRefreshComplete;
    setStatus(text().quranRefreshComplete);
  } catch (error) {
    const message = `Could not refresh Quran source: ${String(error)}`;
    el("quran-source-status").textContent = message;
    setStatus(message);
  } finally {
    button.disabled = false;
    button.textContent = text().quranRefresh;
  }
}

function render(): void {
  if (!appState) return;
  const { settings, cache } = appState;
  applyLanguage();

  renderLocationOptions();
  renderCountrySettings();

  const muteBtn = el("mute-btn");
  muteBtn.textContent = settings.muted ? "🔇" : "🔊";
  muteBtn.classList.toggle("muted", settings.muted);

  el<HTMLInputElement>("autostart-toggle").checked = settings.auto_start;
  renderOutputDevices();

  const remSelect = el<HTMLSelectElement>("reminder-select");
  const remCustom = el<HTMLInputElement>("reminder-custom");
  const mins = settings.reminder_minutes;
  if ([0, 5, 10, 15].includes(mins)) {
    remSelect.value = String(mins);
    remCustom.classList.add("hidden");
  } else {
    remSelect.value = "custom";
    remCustom.value = String(mins);
    remCustom.classList.remove("hidden");
  }

  el("last-synced-text").textContent = cache.last_synced_at
    ? cache.last_synced_at
    : settings.language === "ar" ? "لم تتم المزامنة بعد" : "Not yet synced";

  el<HTMLSelectElement>("api-provider-select").value = settings.api_provider === "custom"
    ? "custom"
    : settings.quran_country_code === "AE" ? "awqaf" : "aladhan";
  el<HTMLInputElement>("api-custom-url-input").value = settings.api_url;
  el<HTMLInputElement>("api-key-input").value = settings.api_key;
  renderApiProviderFields();
  el("global-fallback-name").textContent = settings.global_fallback_file
    ? fileBasename(settings.global_fallback_file)
    : text().none;

  renderPrayers();
  renderQuranSettings();
  renderDailyVerse();
  updateCountdown();
}

function renderApiProviderFields(): void {
  const provider = el<HTMLSelectElement>("api-provider-select").value as PrayerApiProvider;
  el("api-custom-url-field").classList.toggle("hidden", provider !== "custom");
}

function providerLabel(path: string): string {
  const name = path.split("/").pop() ?? path;
  const knownNames: Record<string, string> = {
    "live_365": "Live365",
    "radio.garden": "Radio Garden",
    "radio.net": "Radio.net",
    "tune_in": "TuneIn",
    "zeno.fm": "Zeno.fm",
  };
  return knownNames[name] ?? name.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function radioRequestError(response: Response): Error {
  if (response.status === 403) {
    return new Error("GitHub API rate limit reached. Try refreshing later.");
  }
  return new Error(`GitHub request failed (${response.status} ${response.statusText}).`);
}

async function fetchRadioJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
  if (!response.ok) throw radioRequestError(response);
  return await response.json() as T;
}

function renderRadioProviders(): void {
  const select = el<HTMLSelectElement>("radio-provider-select");
  select.replaceChildren();
  for (const provider of radioProviders) {
    const option = document.createElement("option");
    option.value = provider.path;
    option.textContent = provider.recommended
      ? `${provider.name} · ★★★★★ Recommended`
      : provider.name;
    select.append(option);
  }
  select.value = selectedRadioProvider;
}

async function refreshRadioCatalog(): Promise<void> {
  const refreshButton = el<HTMLButtonElement>("radio-refresh-btn");
  refreshButton.disabled = true;
  el("radio-source-status").textContent = "Refreshing provider catalog…";
  try {
    const [repository, contents] = await Promise.all([
      fetchRadioJson<GitHubRepository>(RADIO_API_URL),
      fetchRadioJson<GitHubContentEntry[]>(`${RADIO_API_URL}/contents?ref=main`),
    ]);
    const excludedDirectories = new Set([
      "+checked+", "+merged+", ".github", "_zoo_", "cue_tree", "extras", "keep_one", "stuff",
    ]);
    radioProviders = contents
      .filter((entry) => entry.type === "dir" && !excludedDirectories.has(entry.name))
      .map((entry) => ({
        name: providerLabel(entry.path),
        path: entry.path,
        recommended: RECOMMENDED_RADIO_PROVIDERS[entry.name],
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    if (radioProviders.length === 0) {
      throw new Error("The playlist repository did not return any radio providers.");
    }
    el("radio-repo-updated").textContent = new Intl.DateTimeFormat(
      appState?.settings.language === "ar" ? "ar" : "en",
      { dateStyle: "medium" },
    ).format(new Date(repository.pushed_at));
    selectedRadioProvider = radioProviders.some((provider) => provider.path === selectedRadioProvider)
      ? selectedRadioProvider
      : radioProviders.find((provider) => provider.path === "live_365")?.path ?? radioProviders[0].path;
    renderRadioProviders();
    await loadRadioProvider(selectedRadioProvider);
  } catch (error) {
    el("radio-source-status").textContent = `Could not refresh radio catalog: ${String(error)}`;
  } finally {
    refreshButton.disabled = false;
  }
}

function parseM3U(playlist: string): RadioStation[] {
  const stations: RadioStation[] = [];
  const seenUrls = new Set<string>();
  let infoLine = "";

  for (const rawLine of playlist.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF:")) {
      infoLine = line;
      continue;
    }
    if (line.startsWith("#")) continue;
    if (!infoLine || !/^https?:\/\//i.test(line)) {
      infoLine = "";
      continue;
    }

    const commaIndex = infoLine.indexOf(",");
    const attributes = commaIndex >= 0 ? infoLine.slice(8, commaIndex) : infoLine.slice(8);
    const stationName = commaIndex >= 0 ? infoLine.slice(commaIndex + 1).trim() : "";
    const metadata: Record<string, string> = {};
    for (const match of attributes.matchAll(/([\w-]+)="([^"]*)"/g)) {
      metadata[match[1].toLowerCase()] = match[2];
    }
    const name = stationName || metadata["tvg-name"] || "Unknown station";
    if (!seenUrls.has(line)) {
      const pathParts = line.split(/[/?#]/).filter(Boolean);
      stations.push({
        id: metadata["tvg-id"] || pathParts[pathParts.length - 1] || name,
        name,
        url: line,
        genre: metadata["group-title"] || metadata.genre || "",
        medium: metadata.medium || metadata.type || metadata["media-type"] || "",
      });
      seenUrls.add(line);
    }
    infoLine = "";
  }

  return stations;
}

async function loadRadioProvider(path: string): Promise<void> {
  const provider = radioProviders.find((item) => item.path === path);
  if (!provider) return;
  selectedRadioProvider = path;
  radioStations = [];
  renderRadioProviders();
  renderRadioStations();
  const requestId = ++radioProviderRequest;
  el("radio-source-status").textContent = `Loading ${provider.name} stations…`;
  try {
    const entries = await fetchRadioJson<GitHubContentEntry[]>(
      `${RADIO_API_URL}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=main`,
    );
    if (!Array.isArray(entries)) {
      throw new Error(`No playlist files were returned for ${provider.name}.`);
    }
    const playlistFiles = entries
      .filter((entry) => entry.type === "file" && entry.name.toLowerCase().endsWith(".m3u"))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (playlistFiles.length === 0) {
      throw new Error(`No M3U playlists were found for ${provider.name}.`);
    }
    const playlistContents = await Promise.all(playlistFiles.map(async (playlistFile) => {
      const rawUrl = playlistFile.download_url
        ?? `https://raw.githubusercontent.com/junguler/m3u-radio-music-playlists/main/${playlistFile.path
          .split("/").map(encodeURIComponent).join("/")}`;
      const response = await fetch(rawUrl);
      if (!response.ok) {
        throw new Error(`Playlist download failed for ${playlistFile.name} (${response.status}).`);
      }
      return await response.text();
    }));
    const seenStationUrls = new Set<string>();
    const stations = playlistContents.flatMap(parseM3U).filter((station) => {
      if (seenStationUrls.has(station.url)) return false;
      seenStationUrls.add(station.url);
      return true;
    });
    if (requestId !== radioProviderRequest) return;
    radioStations = stations;
    renderRadioStations();
    el("radio-source-status").textContent = stations.length
      ? `${stations.length.toLocaleString()} stations from ${playlistFiles.length} playlists · ${provider.name} · ${radioProviders.length} providers`
      : `No stations were found in the ${playlistFiles.length} M3U playlists for ${provider.name}.`;
  } catch (error) {
    if (requestId !== radioProviderRequest) return;
    el("radio-source-status").textContent = `Could not load ${provider.name}: ${String(error)}`;
  }
}

function renderRadioStations(): void {
  const rows = el("radio-station-rows");
  rows.replaceChildren();
  const query = el<HTMLInputElement>("radio-station-search").value.trim().toLocaleLowerCase();
  const filteredStations = radioStations.filter((station) => [
    station.name, station.id, station.genre, station.medium,
  ].some((value) => value.toLocaleLowerCase().includes(query)));
  el("radio-station-count").textContent = query
    ? `${filteredStations.length.toLocaleString()} / ${radioStations.length.toLocaleString()}`
    : radioStations.length.toLocaleString();
  for (const station of filteredStations) {
    const row = document.createElement("div");
    row.className = "radio-station-row";
    row.draggable = true;
    row.classList.toggle("is-selected", selectedRadioStation?.url === station.url);
    row.setAttribute("role", "button");
    row.setAttribute("aria-pressed", String(selectedRadioStation?.url === station.url));
    row.tabIndex = 0;
    row.title = station.url;
    const selectStation = () => {
      selectedRadioStation = station;
      rows.querySelectorAll<HTMLElement>(".radio-station-row").forEach((stationRow) => {
        const selected = stationRow === row;
        stationRow.classList.toggle("is-selected", selected);
        stationRow.setAttribute("aria-pressed", String(selected));
      });
      el("radio-schedule-status").textContent =
        `Selected ${station.name}. Click a day to schedule it, or drag it to a day.`;
    };
    row.addEventListener("click", selectStation);
    row.addEventListener("dblclick", (event) => {
      if (event.target instanceof Element && event.target.closest("button")) return;
      event.preventDefault();
      event.stopPropagation();
      addRadioStationToDay(station, selectedRadioDate);
    });
    row.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      selectStation();
    });
    row.addEventListener("dragstart", (event) => {
      selectStation();
      setRadioDragPayload(event, {
        type: "station",
        station,
      });
    });
    row.addEventListener("dragend", () => {
      radioDragPayload = null;
    });

    const name = document.createElement("span");
    name.className = "radio-station-name";
    name.textContent = station.name;
    const id = document.createElement("span");
    id.className = "radio-station-id";
    id.textContent = station.id;
    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "radio-preview-btn";
    preview.dataset.stationUrl = station.url;
    preview.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      void toggleRadioPreview(station);
    });
    const detail = document.createElement("span");
    detail.className = "radio-station-detail";
    detail.textContent = [station.genre, station.medium].filter(Boolean).join(" · ") || "—";
    row.append(name, id, preview, detail);
    rows.append(row);
  }
  updateRadioPreviewButtons();
}

function updateRadioPreviewButtons(): void {
  const isPlaying = (url: string) =>
    manualRadioStationUrl === url && radioAudio !== null && !radioAudio.paused;
  document.querySelectorAll<HTMLButtonElement>(".radio-preview-btn").forEach((button) => {
    const playing = isPlaying(button.dataset.stationUrl ?? "");
    button.textContent = playing ? "⏸" : "🔊";
    button.classList.toggle("is-playing", playing);
    button.title = playing ? "Pause live station" : "Play live station";
    button.setAttribute("aria-label", button.title);
    button.setAttribute("aria-pressed", String(playing));
  });
}

function ensureRadioAudio(): HTMLAudioElement {
  if (!radioAudio) {
    radioAudio = new Audio();
    radioAudio.addEventListener("error", () => {
      const details = radioAudio?.error?.message;
      if (manualRadioStationUrl) {
        manualRadioStationUrl = null;
        lastScheduledRadioKey = "";
        updateRadioPreviewButtons();
        setRadioPlaybackStatus(`Radio preview failed${details ? `: ${details}` : "."}`);
        void checkRadioSchedule();
      } else {
        setRadioPlaybackStatus(`Radio stream failed${details ? `: ${details}` : "."}`);
      }
    });
  }
  return radioAudio;
}

async function toggleRadioPreview(station: RadioStation): Promise<void> {
  const player = ensureRadioAudio();
  if (manualRadioStationUrl === station.url && !player.paused) {
    player.pause();
    manualRadioStationUrl = null;
    lastScheduledRadioKey = "";
    updateRadioPreviewButtons();
    setRadioPlaybackStatus(`Paused ${station.name}`);
    await checkRadioSchedule();
    return;
  }

  manualRadioStationUrl = station.url;
  suppressedRadioScheduleKey = "";
  lastScheduledRadioKey = "";
  player.src = station.url;
  player.volume = Math.min(1, Math.max(0, radioVolume));
  updateRadioPreviewButtons();
  try {
    await player.play();
    if (manualRadioStationUrl === station.url) {
      updateRadioPreviewButtons();
      setRadioPlaybackStatus(`Playing ${station.name}`);
    }
  } catch (error) {
    if (manualRadioStationUrl !== station.url) return;
    manualRadioStationUrl = null;
    lastScheduledRadioKey = "";
    updateRadioPreviewButtons();
    setRadioPlaybackStatus(`Could not play ${station.name}: ${String(error)}`);
    await checkRadioSchedule();
  }
}

function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseReleaseVersion(value: string): number[] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(value);
  return match ? match.slice(1, 4).map(Number) : null;
}

function isNewerRelease(latestTag: string, currentVersion: string): boolean {
  const latest = parseReleaseVersion(latestTag);
  const current = parseReleaseVersion(currentVersion);
  if (!latest || !current) return false;
  for (let index = 0; index < latest.length; index += 1) {
    if (latest[index] !== current[index]) return latest[index] > current[index];
  }
  return false;
}

function showUpdateNotice(releaseUrl: string): void {
  availableReleaseUrl = releaseUrl;
  el("update-notice-link").textContent = text().updateAvailable;
  el("update-notice-close").setAttribute("aria-label", text().close);
  el("update-notice").classList.remove("hidden");
  el("info-btn").classList.add("has-update");
}

function dismissUpdateNotice(): void {
  try {
    localStorage.setItem(UPDATE_NOTICE_DISMISSED_KEY, localDateKey(new Date()));
  } catch (error) {
    setStatus(`Could not save update notice dismissal: ${String(error)}`);
  }
  availableReleaseUrl = null;
  el("update-notice").classList.add("hidden");
  el("info-btn").classList.remove("has-update");
}

async function checkForUpdates(): Promise<void> {
  let dismissedDate: string | null = null;
  try {
    dismissedDate = localStorage.getItem(UPDATE_NOTICE_DISMISSED_KEY);
  } catch (error) {
    setStatus(`Could not read update notice preference: ${String(error)}`);
  }
  if (dismissedDate === localDateKey(new Date())) return;

  try {
    const response = await fetch(RELEASES_API_URL, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}.`);
    const value: unknown = await response.json();
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new Error("GitHub returned an invalid release response.");
    }
    const release = value as Record<string, unknown>;
    if (
      typeof release.tag_name !== "string"
      || typeof release.html_url !== "string"
      || typeof release.draft !== "boolean"
      || typeof release.prerelease !== "boolean"
    ) {
      throw new Error("GitHub release response is missing required fields.");
    }
    const latest: GitHubRelease = {
      tag_name: release.tag_name,
      html_url: release.html_url,
      draft: release.draft,
      prerelease: release.prerelease,
    };
    const releaseUrl = new URL(latest.html_url);
    if (
      !latest.draft
      && !latest.prerelease
      && isNewerRelease(latest.tag_name, CURRENT_APP_VERSION)
      && releaseUrl.protocol === "https:"
      && releaseUrl.hostname === "github.com"
      && releaseUrl.pathname.startsWith("/x1t9/praywithme/releases/")
    ) {
      showUpdateNotice(releaseUrl.href);
    }
  } catch (error) {
    setStatus(`Could not check for updates: ${String(error)}`);
  }
}

function dateFromKey(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (localDateKey(date) !== value) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function startOfWeek(date: Date, weekStartDay = 1): Date {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const daysSinceStart = (start.getDay() - weekStartDay + 7) % 7;
  start.setDate(start.getDate() - daysSinceStart);
  return start;
}

function loadRadioWeekStart(): void {
  const defaultWeekStart = localDateKey(startOfWeek(new Date()));
  try {
    const stored = localStorage.getItem(RADIO_WEEK_START_KEY);
    if (stored && !dateFromKey(stored)) {
      radioWeekStartDate = defaultWeekStart;
      el("radio-schedule-status").textContent = "Saved week start was invalid; showing Monday-first week.";
      return;
    }
    radioWeekStartDate = stored || defaultWeekStart;
  } catch (error) {
    radioWeekStartDate = defaultWeekStart;
    el("radio-schedule-status").textContent = `Could not read saved week start: ${String(error)}`;
  }
}

function saveRadioWeekStart(): void {
  try {
    localStorage.setItem(RADIO_WEEK_START_KEY, radioWeekStartDate);
  } catch (error) {
    el("radio-schedule-status").textContent = `Could not save week start: ${String(error)}`;
  }
}

function renderRadioWeekStartControls(): void {
  const daySelect = el<HTMLSelectElement>("radio-week-start-day");
  daySelect.replaceChildren();
  const baseSunday = new Date(2024, 0, 7);
  const language = appState?.settings.language === "ar" ? "ar" : "en";
  const weekdayFormatter = new Intl.DateTimeFormat(language, { weekday: "long" });
  for (let weekday = 0; weekday < 7; weekday += 1) {
    const date = new Date(baseSunday);
    date.setDate(baseSunday.getDate() + weekday);
    const option = document.createElement("option");
    option.value = String(weekday);
    option.textContent = weekdayFormatter.format(date);
    daySelect.append(option);
  }

  const start = dateFromKey(radioWeekStartDate) ?? new Date();
  daySelect.value = String(start.getDay());
}

function radioWeekDates(): Date[] {
  const start = dateFromKey(radioWeekStartDate) ?? new Date();
  start.setHours(0, 0, 0, 0);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function saveRadioSchedule(): void {
  try {
    localStorage.setItem(RADIO_STORAGE_KEY, JSON.stringify(radioSchedule));
    suppressedRadioScheduleKey = "";
    el("radio-schedule-status").textContent = "Schedule saved on this device";
    void checkRadioSchedule();
  } catch (error) {
    el("radio-schedule-status").textContent = `Could not save schedule: ${String(error)}`;
  }
}

function clockTimeMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatRadioTime12Hour(value: string): string {
  const minutes = clockTimeMinutes(value);
  if (minutes === null) return value;
  const hours = Math.floor(minutes / 60);
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes % 60).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

function parseRadioTime12Hour(value: string): string | null {
  const match = /^(1[0-2]|0?[1-9]):([0-5]\d)\s*(AM|PM)$/i.exec(value.trim());
  if (!match) return null;
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hours += 12;
  return `${String(hours).padStart(2, "0")}:${match[2]}`;
}

function renderRadioTimeOptions(): void {
  const options = el<HTMLDataListElement>("radio-time-options");
  if (options.options.length > 0) return;
  for (let minutes = 0; minutes < 24 * 60; minutes += 15) {
    const option = document.createElement("option");
    const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    option.value = formatRadioTime12Hour(time);
    options.append(option);
  }
}

function saveRadioScheduleTime(
  entry: RadioScheduleEntry,
  field: "startTime" | "endTime",
  input: HTMLInputElement,
): void {
  const parsed = parseRadioTime12Hour(input.value);
  const otherTime = field === "startTime" ? entry.endTime : entry.startTime;
  if (parsed === null || parsed === otherTime) {
    el("radio-schedule-status").textContent = "Start and end times must be valid and different.";
    input.value = formatRadioTime12Hour(entry[field]);
    return;
  }
  entry[field] = parsed;
  input.value = formatRadioTime12Hour(parsed);
  saveRadioSchedule();
}

function addMinutesToClockTime(value: string, minutes: number): string | null {
  const currentMinutes = clockTimeMinutes(value);
  if (currentMinutes === null) return null;
  const nextMinutes = (currentMinutes + minutes) % (24 * 60);
  return `${String(Math.floor(nextMinutes / 60)).padStart(2, "0")}:${String(nextMinutes % 60).padStart(2, "0")}`;
}

function setRadioDragPayload(event: DragEvent, payload: RadioDragPayload): void {
  radioDragPayload = payload;
  const transfer = event.dataTransfer;
  if (!transfer) return;
  const value = JSON.stringify(payload);
  transfer.setData("text/plain", value);
  transfer.effectAllowed = payload.type === "station" ? "copy" : "move";
}

function isRadioStation(value: unknown): value is RadioStation {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const station = value as Record<string, unknown>;
  return typeof station.id === "string"
    && typeof station.name === "string"
    && typeof station.url === "string"
    && typeof station.genre === "string"
    && typeof station.medium === "string";
}

function readRadioDragPayload(event: DragEvent): RadioDragPayload | null {
  const transfer = event.dataTransfer;
  const raw = transfer
    ? transfer.getData("text/plain")
    : "";
  if (!raw) return radioDragPayload;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const payload = parsed as Record<string, unknown>;
    if (payload.type === "schedule") {
      return typeof payload.sourceDate === "string" && typeof payload.entryId === "string"
        ? { type: "schedule", sourceDate: payload.sourceDate, entryId: payload.entryId }
        : null;
    }
    if (payload.type !== "station" || !isRadioStation(payload.station)) return null;
    const station = payload.station;
    return {
      type: "station",
      station,
    };
  } catch {
    return radioDragPayload;
  }
}

function newRadioScheduleEntry(station: RadioStation): RadioScheduleEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    station,
    startTime: "08:00",
    endTime: "09:00",
    enabled: true,
  };
}

function addRadioStationToDay(station: RadioStation, dateKey: string): void {
  radioSchedule[dateKey] ??= [];
  radioSchedule[dateKey].push(newRadioScheduleEntry(station));
  selectedRadioStation = null;
  selectedRadioDate = dateKey;
  saveRadioSchedule();
  renderRadioStations();
  renderRadioBoard();
}

function moveRadioScheduleEntry(
  sourceDate: string,
  entryId: string,
  targetDate: string,
  targetEntryId: string | null,
): void {
  const sourceEntries = radioSchedule[sourceDate] ?? [];
  const sourceIndex = sourceEntries.findIndex((entry) => entry.id === entryId);
  if (sourceIndex < 0 || targetEntryId === entryId) return;
  const [moving] = sourceEntries.splice(sourceIndex, 1);
  const targetEntries = radioSchedule[targetDate] ?? [];
  const targetIndex = targetEntryId
    ? targetEntries.findIndex((entry) => entry.id === targetEntryId)
    : targetEntries.length;
  targetEntries.splice(targetIndex < 0 ? targetEntries.length : targetIndex, 0, moving);
  radioSchedule[targetDate] = targetEntries;
  selectedRadioDate = targetDate;
  saveRadioSchedule();
  renderRadioBoard();
}

function renderRadioBoard(): void {
  const board = el("radio-week-board");
  board.replaceChildren();
  renderRadioTimeOptions();
  const dates = radioWeekDates();
  if (!dates.some((date) => localDateKey(date) === selectedRadioDate)) {
    selectedRadioDate = localDateKey(dates[0]);
  }
  const language = appState?.settings.language === "ar" ? "ar" : "en";
  const dayFormatter = new Intl.DateTimeFormat(language, { weekday: "short" });
  const dateFormatter = new Intl.DateTimeFormat(language, { month: "short", day: "numeric" });

  for (const date of dates) {
    const dateKey = localDateKey(date);
    const column = document.createElement("section");
    column.className = "radio-day-column";
    column.classList.toggle("is-selected", dateKey === selectedRadioDate);
    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = radioDragPayload?.type === "schedule" ? "move" : "copy";
      }
      column.classList.add("is-drop-target");
    });
    column.addEventListener("dragleave", (event) => {
      if (!column.contains(event.relatedTarget as Node | null)) {
        column.classList.remove("is-drop-target");
      }
    });
    column.addEventListener("drop", (event) => {
      event.preventDefault();
      column.classList.remove("is-drop-target");
      const payload = readRadioDragPayload(event);
      radioDragPayload = null;
      if (!payload) {
        el("radio-schedule-status").textContent = "Drop a station or scheduled slot onto a day.";
        return;
      }
      if (payload.type === "station") {
        addRadioStationToDay(payload.station, dateKey);
      } else {
        moveRadioScheduleEntry(payload.sourceDate, payload.entryId, dateKey, null);
      }
    });
    column.addEventListener("click", (event) => {
      if (!selectedRadioStation || !(event.target instanceof Element)) return;
      if (event.target.closest("button, input, article, .radio-day-header")) return;
      addRadioStationToDay(selectedRadioStation, dateKey);
    });

    const header = document.createElement("header");
    header.className = "radio-day-header";
    header.tabIndex = 0;
    header.setAttribute("role", "button");
    header.setAttribute("aria-pressed", String(dateKey === selectedRadioDate));
    header.setAttribute("aria-label", `Select ${dayFormatter.format(date)} ${dateFormatter.format(date)}`);
    const selectDate = () => {
      selectedRadioDate = dateKey;
      el("radio-schedule-status").textContent =
        `Selected ${dayFormatter.format(date)} ${dateFormatter.format(date)}. Double-click a station to add it here.`;
      renderRadioBoard();
    };
    header.addEventListener("click", selectDate);
    header.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      selectDate();
    });
    const dayName = document.createElement("strong");
    dayName.textContent = dayFormatter.format(date);
    const dateText = document.createElement("span");
    dateText.textContent = dateFormatter.format(date);
    header.append(dayName, dateText);
    if (dateKey === localDateKey(new Date())) {
      const today = document.createElement("span");
      today.className = "radio-today-label";
      today.textContent = "Today";
      header.append(today);
    }
    column.append(header);

    const entries = radioSchedule[dateKey] ?? [];
    for (const entry of entries) {
      const card = document.createElement("article");
      card.className = `radio-schedule-card${entry.enabled ? "" : " is-disabled"}`;
      card.draggable = true;
      card.addEventListener("dragstart", (event) => {
        if (event.target instanceof Element && event.target.closest("button, input, label")) {
          event.preventDefault();
          return;
        }
        setRadioDragPayload(event, {
          type: "schedule",
          sourceDate: dateKey,
          entryId: entry.id,
        });
      });
      card.addEventListener("dragend", () => {
        radioDragPayload = null;
      });
      card.addEventListener("dragover", (event) => {
        event.preventDefault();
        if (event.dataTransfer) {
          event.dataTransfer.dropEffect = radioDragPayload?.type === "schedule" ? "move" : "copy";
        }
        card.classList.add("is-drop-target");
      });
      card.addEventListener("dragleave", (event) => {
        if (!card.contains(event.relatedTarget as Node | null)) {
          card.classList.remove("is-drop-target");
        }
      });
      card.addEventListener("drop", (event) => {
        event.preventDefault();
        event.stopPropagation();
        card.classList.remove("is-drop-target");
        const payload = readRadioDragPayload(event);
        radioDragPayload = null;
        if (payload?.type === "station") {
          addRadioStationToDay(payload.station, dateKey);
        } else if (payload?.type === "schedule") {
          moveRadioScheduleEntry(payload.sourceDate, payload.entryId, dateKey, entry.id);
        }
      });
      const stationName = document.createElement("strong");
      stationName.className = "radio-schedule-name";
      stationName.textContent = entry.station.name;
      stationName.title = "Drag this card to move or reorder the slot";

      const details = document.createElement("span");
      details.className = "radio-schedule-detail";
      details.textContent = [entry.station.genre, entry.station.medium].filter(Boolean).join(" · ")
        || entry.station.id;

      const timeRow = document.createElement("div");
      timeRow.className = "radio-schedule-time-row";
      const enabled = document.createElement("input");
      enabled.type = "checkbox";
      enabled.checked = entry.enabled;
      enabled.title = "Enable this scheduled station";
      enabled.addEventListener("change", () => {
        entry.enabled = enabled.checked;
        saveRadioSchedule();
        renderRadioBoard();
      });
      const enabledLabel = document.createElement("label");
      enabledLabel.className = "radio-enabled-toggle";
      const enabledText = document.createElement("span");
      enabledText.textContent = "Enabled";
      enabledLabel.append(enabled, enabledText);
      const makeTimeField = (labelText: string, field: "startTime" | "endTime"): HTMLLabelElement => {
        const label = document.createElement("label");
        label.className = "radio-time-field";
        const caption = document.createElement("span");
        caption.textContent = labelText;
        const input = document.createElement("input");
        input.className = "radio-schedule-time-input";
        input.type = "text";
        input.inputMode = "text";
        input.autocomplete = "off";
        input.setAttribute("list", "radio-time-options");
        input.value = formatRadioTime12Hour(entry[field]);
        input.title = `Station ${labelText.toLowerCase()} time`;
        input.setAttribute("aria-label", `${entry.station.name} ${labelText.toLowerCase()} time`);
        input.addEventListener("change", () => saveRadioScheduleTime(entry, field, input));
        label.append(caption, input);
        return label;
      };
      timeRow.append(makeTimeField("Start", "startTime"), makeTimeField("End", "endTime"));
      const actionRow = document.createElement("div");
      actionRow.className = "radio-schedule-action-row";
      const duplicate = document.createElement("button");
      duplicate.type = "button";
      duplicate.className = "radio-card-action";
      duplicate.textContent = "⧉";
      duplicate.title = "Duplicate this time slot";
      duplicate.addEventListener("click", () => {
        radioSchedule[dateKey] ??= [];
        radioSchedule[dateKey].push({
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        });
        saveRadioSchedule();
        renderRadioBoard();
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "radio-card-action radio-card-remove";
      remove.textContent = "×";
      remove.title = "Remove this time slot";
      remove.addEventListener("click", () => {
        radioSchedule[dateKey] = (radioSchedule[dateKey] ?? []).filter((item) => item.id !== entry.id);
        saveRadioSchedule();
        renderRadioBoard();
      });
      actionRow.append(enabledLabel, duplicate, remove);
      card.append(stationName, details, timeRow, actionRow);
      column.append(card);
    }

    if (entries.length === 0) {
      const hint = document.createElement("span");
      hint.className = "radio-day-empty";
      hint.textContent = "Drop a station here";
      column.append(hint);
    }
    board.append(column);
  }
}

function loadRadioSchedule(): void {
  try {
    const stored = localStorage.getItem(RADIO_STORAGE_KEY);
    if (!stored) return;
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("Saved schedule has an invalid format.");
    }
    const schedule: Record<string, RadioScheduleEntry[]> = {};
    let skippedEntries = 0;
    for (const [date, value] of Object.entries(parsed)) {
      if (!dateFromKey(date) || !Array.isArray(value)) continue;
      const entries: RadioScheduleEntry[] = [];
      for (const entry of value) {
        if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
          skippedEntries += 1;
          continue;
        }
        const item = entry as Record<string, unknown>;
        const startTime = typeof item.startTime === "string" ? item.startTime : item.time;
        const endTime = typeof item.endTime === "string"
          ? item.endTime
          : typeof startTime === "string" ? addMinutesToClockTime(startTime, 60) : null;
        const startMinutes = typeof startTime === "string" ? clockTimeMinutes(startTime) : null;
        const endMinutes = typeof endTime === "string" ? clockTimeMinutes(endTime) : null;
        if (
          typeof item.id !== "string"
          || typeof startTime !== "string"
          || typeof endTime !== "string"
          || startMinutes === null
          || endMinutes === null
          || startMinutes === endMinutes
          || typeof item.enabled !== "boolean"
          || !isRadioStation(item.station)
        ) {
          skippedEntries += 1;
          continue;
        }
        entries.push({
          id: item.id,
          station: item.station,
          startTime,
          endTime,
          enabled: item.enabled,
        });
      }
      schedule[date] = entries;
    }
    radioSchedule = schedule;
    if (skippedEntries > 0) {
      el("radio-schedule-status").textContent =
        `Skipped ${skippedEntries} invalid saved radio schedule item${skippedEntries === 1 ? "" : "s"}.`;
    }
  } catch (error) {
    el("radio-schedule-status").textContent = `Could not read saved schedule: ${String(error)}`;
  }
}

function renderRadioFadeSettings(): void {
  el<HTMLInputElement>("radio-fade-out-minutes").value = String(radioFadeSettings.fadeOutMinutes);
  el<HTMLInputElement>("radio-fade-in-minutes").value = String(radioFadeSettings.fadeInMinutes);
  el<HTMLInputElement>("radio-transition-seconds").value = String(radioFadeSettings.transitionSeconds);
}

function isWholeNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

function loadRadioFadeSettings(): void {
  try {
    const stored = localStorage.getItem(RADIO_FADE_SETTINGS_KEY);
    if (!stored) {
      renderRadioFadeSettings();
      return;
    }
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      throw new Error("Saved radio fade settings have an invalid format.");
    }
    const settings = parsed as Record<string, unknown>;
    const fadeOutMinutes = settings.fadeOutMinutes;
    const fadeInMinutes = settings.fadeInMinutes;
    const transitionSeconds = settings.transitionSeconds;
    if (
      !isWholeNumberInRange(fadeOutMinutes, 0, 120)
      || !isWholeNumberInRange(fadeInMinutes, 0, 120)
      || !isWholeNumberInRange(transitionSeconds, 1, 300)
    ) {
      throw new Error("Saved radio fade settings are outside the allowed range.");
    }
    radioFadeSettings = {
      fadeOutMinutes,
      fadeInMinutes,
      transitionSeconds,
    };
  } catch (error) {
    radioFadeSettings = { ...DEFAULT_RADIO_FADE_SETTINGS };
    el("radio-schedule-status").textContent = `Could not load radio fade settings: ${String(error)}`;
  }
  renderRadioFadeSettings();
}

function saveRadioFadeSettings(): void {
  try {
    const fadeOutMinutes = Number(el<HTMLInputElement>("radio-fade-out-minutes").value);
    const fadeInMinutes = Number(el<HTMLInputElement>("radio-fade-in-minutes").value);
    const transitionSeconds = Number(el<HTMLInputElement>("radio-transition-seconds").value);
    if (!Number.isInteger(fadeOutMinutes) || fadeOutMinutes < 0 || fadeOutMinutes > 120) {
      throw new Error("Fade-out minutes must be a whole number from 0 to 120.");
    }
    if (!Number.isInteger(fadeInMinutes) || fadeInMinutes < 0 || fadeInMinutes > 120) {
      throw new Error("Resume delay must be a whole number from 0 to 120.");
    }
    if (!Number.isInteger(transitionSeconds) || transitionSeconds < 1 || transitionSeconds > 300) {
      throw new Error("Transition seconds must be a whole number from 1 to 300.");
    }
    radioFadeSettings = { fadeOutMinutes, fadeInMinutes, transitionSeconds };
    localStorage.setItem(RADIO_FADE_SETTINGS_KEY, JSON.stringify(radioFadeSettings));
    el("radio-schedule-status").textContent = "Radio fade settings saved on this device";
    void checkRadioSchedule();
  } catch (error) {
    el("radio-schedule-status").textContent = `Could not save radio fade settings: ${String(error)}`;
    renderRadioFadeSettings();
  }
}

async function openRadio(): Promise<void> {
  try {
    await tauri.core.invoke("set_radio_window", { expanded: true });
    el("radio-modal").classList.remove("hidden");
    renderRadioWeekStartControls();
    renderRadioBoard();
    if (radioProviders.length === 0) {
      await refreshRadioCatalog();
    } else {
      renderRadioProviders();
      renderRadioStations();
    }
  } catch (error) {
    setStatus(`Could not open Radio: ${String(error)}`);
  }
}

async function closeRadio(): Promise<void> {
  el("radio-modal").classList.add("hidden");
  try {
    await tauri.core.invoke("set_radio_window", { expanded: false });
  } catch (error) {
    setStatus(`Could not restore the main window size: ${String(error)}`);
  }
}

function setRadioPlaybackStatus(message: string): void {
  setStatus(message);
  if (!el("radio-modal").classList.contains("hidden")) {
    el("radio-schedule-status").textContent = message;
  }
}

function updateRadioVolume(now: number): void {
  if (radioVolumeRamp) {
    const progress = radioVolumeRamp.durationMs === 0
      ? 1
      : Math.min(1, Math.max(0, (now - radioVolumeRamp.startedAt) / radioVolumeRamp.durationMs));
    radioVolume = radioVolumeRamp.from + (radioVolumeRamp.to - radioVolumeRamp.from) * progress;
    if (progress === 1) radioVolumeRamp = null;
  }
  if (radioAudio) radioAudio.volume = Math.min(1, Math.max(0, radioVolume));
}

function rampRadioVolumeTo(target: number, now: number, durationSeconds: number): void {
  updateRadioVolume(now);
  const currentTarget = radioVolumeRamp?.to ?? radioVolume;
  if (Math.abs(currentTarget - target) < 0.001) return;
  const durationMs = Math.max(0, durationSeconds * 1000);
  if (durationMs === 0) {
    radioVolume = target;
    radioVolumeRamp = null;
    updateRadioVolume(now);
    return;
  }
  radioVolumeRamp = { from: radioVolume, to: target, startedAt: now, durationMs };
}

function stopRadioStream(resetDucking: boolean): void {
  if (radioAudio) {
    radioAudio.pause();
    radioAudio.removeAttribute("src");
    radioAudio.load();
  }
  if (resetDucking) {
    radioVolume = 1;
    radioVolumeRamp = null;
    radioWasDuckedByAppAudio = false;
    radioResumeAt = null;
    scheduledPrayerFade = null;
  }
}

function stopRadioPlayback(): void {
  suppressedRadioScheduleKey = activeRadioScheduleEntry(new Date())?.key ?? lastScheduledRadioKey;
  manualRadioStationUrl = null;
  stopRadioStream(false);
  updateRadioPreviewButtons();
  setRadioPlaybackStatus("Radio playback stopped.");
}

function activeRadioScheduleEntry(now: Date): { entry: RadioScheduleEntry; key: string } | null {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const activeEntries: Array<{ entry: RadioScheduleEntry; key: string; start: number }> = [];
  for (const date of [yesterday, today]) {
    const dateKey = localDateKey(date);
    for (const entry of radioSchedule[dateKey] ?? []) {
      if (!entry.enabled) continue;
      const startMinutes = clockTimeMinutes(entry.startTime);
      const endMinutes = clockTimeMinutes(entry.endTime);
      if (startMinutes === null || endMinutes === null || startMinutes === endMinutes) continue;
      const start = new Date(date);
      start.setHours(Math.floor(startMinutes / 60), startMinutes % 60, 0, 0);
      const end = new Date(date);
      end.setHours(Math.floor(endMinutes / 60), endMinutes % 60, 0, 0);
      if (endMinutes < startMinutes) end.setDate(end.getDate() + 1);
      if (now >= start && now < end) {
        activeEntries.push({ entry, key: `${dateKey}:${entry.id}`, start: start.getTime() });
      }
    }
  }
  const active = activeEntries.sort((a, b) => a.start - b.start).pop();
  return active ? { entry: active.entry, key: active.key } : null;
}

function nextEnabledPrayer(now: Date): ScheduledPrayer | null {
  if (!appState || appState.settings.muted) return null;
  let nextPrayer: ScheduledPrayer | null = null;
  for (const day of appState.cache.days) {
    const date = dateFromKey(day.date);
    if (!date) continue;
    for (const prayer of PRAYERS) {
      if (!appState.settings.prayers[prayer]?.enabled) continue;
      const match = /^(\d{2}):(\d{2})$/.exec(timeForPrayer(day, prayer));
      if (!match) continue;
      const at = new Date(date);
      at.setHours(Number(match[1]), Number(match[2]), 0, 0);
      if (at.getTime() <= now.getTime()) continue;
      if (!nextPrayer || at.getTime() < nextPrayer.at) {
        nextPrayer = { key: `${day.date}:${prayer}`, at: at.getTime() };
      }
    }
  }
  return nextPrayer;
}

function updateRadioDucking(now: Date, appAudioActive: boolean): void {
  const nowMs = now.getTime();
  const transitionSeconds = radioFadeSettings.transitionSeconds;
  if (appAudioActive) {
    radioWasDuckedByAppAudio = true;
    radioResumeAt = null;
    scheduledPrayerFade = null;
    rampRadioVolumeTo(0, nowMs, transitionSeconds);
    return;
  }

  if (radioWasDuckedByAppAudio) {
    radioWasDuckedByAppAudio = false;
    radioResumeAt = nowMs + radioFadeSettings.fadeInMinutes * 60_000;
  }

  if (scheduledPrayerFade) {
    const resumeAfter = scheduledPrayerFade.at + radioFadeSettings.fadeInMinutes * 60_000;
    if (nowMs < resumeAfter) {
      rampRadioVolumeTo(0, nowMs, transitionSeconds);
      return;
    }
    scheduledPrayerFade = null;
  }

  if (radioResumeAt !== null) {
    if (nowMs < radioResumeAt) {
      rampRadioVolumeTo(0, nowMs, transitionSeconds);
      return;
    }
    radioResumeAt = null;
    rampRadioVolumeTo(1, nowMs, transitionSeconds);
    return;
  }

  const upcomingPrayer = nextEnabledPrayer(now);
  if (upcomingPrayer && radioFadeSettings.fadeOutMinutes > 0) {
    const fadeStartAt = upcomingPrayer.at - radioFadeSettings.fadeOutMinutes * 60_000;
    if (nowMs >= fadeStartAt && nowMs < upcomingPrayer.at) {
      scheduledPrayerFade = upcomingPrayer;
      const secondsUntilPrayer = Math.max(0, (upcomingPrayer.at - nowMs) / 1000);
      rampRadioVolumeTo(0, nowMs, Math.min(transitionSeconds, secondsUntilPrayer));
      return;
    }
  }

  rampRadioVolumeTo(1, nowMs, transitionSeconds);
}

async function checkRadioSchedule(): Promise<void> {
  if (radioCheckInProgress) return;
  radioCheckInProgress = true;
  try {
    const now = new Date();
    const appAudioActive = await tauri.core.invoke<boolean>("is_audio_active");
    el("prayers-list").classList.toggle("is-prayer-audio-playing", appAudioActive);
    if (manualRadioStationUrl) {
      updateRadioDucking(now, appAudioActive);
      updateRadioVolume(now.getTime());
      return;
    }
    const scheduled = activeRadioScheduleEntry(now);
    if (!scheduled) {
      if (lastScheduledRadioKey || (radioAudio && !radioAudio.paused)) stopRadioStream(true);
      lastScheduledRadioKey = "";
      suppressedRadioScheduleKey = "";
      return;
    }

    if (suppressedRadioScheduleKey && suppressedRadioScheduleKey !== scheduled.key) {
      suppressedRadioScheduleKey = "";
    }
    if (suppressedRadioScheduleKey === scheduled.key) {
      if (radioAudio && !radioAudio.paused) stopRadioStream(false);
      lastScheduledRadioKey = scheduled.key;
      return;
    }

    if (lastScheduledRadioKey !== scheduled.key) {
      lastScheduledRadioKey = scheduled.key;
      const player = ensureRadioAudio();
      player.src = scheduled.entry.station.url;
      player.volume = radioVolume;
      player.play().then(() => {
        setRadioPlaybackStatus(`Playing ${scheduled.entry.station.name}`);
      }).catch((error: unknown) => {
        setRadioPlaybackStatus(`Could not play ${scheduled.entry.station.name}: ${String(error)}`);
      });
    }

    updateRadioDucking(now, appAudioActive);
  } catch (error) {
    setRadioPlaybackStatus(`Could not check radio schedule: ${String(error)}`);
  } finally {
    radioCheckInProgress = false;
  }
}

function bindEvents(): void {
  el("country-picker-btn").addEventListener("click", () => {
    openCountryPicker();
  });
  el("close-country-modal").addEventListener("click", () => {
    el("country-modal").classList.add("hidden");
  });
  el("country-modal").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) {
      el("country-modal").classList.add("hidden");
    }
  });
  el<HTMLInputElement>("country-search").addEventListener("input", renderCountryList);

  ["quran-btn", "quran-title-btn"].forEach((id) => {
    el(id).addEventListener("click", () => {
      void openQuranSettings();
    });
  });
  el("close-quran-modal").addEventListener("click", () => {
    el("quran-modal").classList.add("hidden");
  });
  el("quran-modal").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) {
      el("quran-modal").classList.add("hidden");
    }
  });
  el("quran-source-link").addEventListener("click", async (event) => {
    event.preventDefault();
    const url = quranSourceInfo?.source_url;
    if (url) await tauri.core.invoke("open_external_url", { url });
  });
  el("quran-refresh-btn").addEventListener("click", () => {
    void refreshQuranSource();
  });
  el<HTMLInputElement>("quran-enabled-toggle").addEventListener("change", (event) => {
    if (!appState) return;
    appState.settings.quran_enabled = (event.currentTarget as HTMLInputElement).checked;
    void saveSettings(appState.settings);
  });
  el<HTMLSelectElement>("quran-mode-select").addEventListener("change", (event) => {
    if (!appState) return;
    appState.settings.quran_mode =
      (event.currentTarget as HTMLSelectElement).value as QuranPlaybackMode;
    void saveSettings(appState.settings);
  });

  el("radio-btn").addEventListener("click", () => {
    void openRadio();
  });
  el("close-radio-modal").addEventListener("click", () => {
    void closeRadio();
  });
  el("radio-modal").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) void closeRadio();
  });
  el("radio-refresh-btn").addEventListener("click", () => {
    void refreshRadioCatalog();
  });
  el("radio-stop-btn").addEventListener("click", stopRadioPlayback);
  el<HTMLInputElement>("radio-fade-out-minutes").addEventListener("change", saveRadioFadeSettings);
  el<HTMLInputElement>("radio-fade-in-minutes").addEventListener("change", saveRadioFadeSettings);
  el<HTMLInputElement>("radio-transition-seconds").addEventListener("change", saveRadioFadeSettings);
  el<HTMLSelectElement>("radio-provider-select").addEventListener("change", (event) => {
    void loadRadioProvider((event.currentTarget as HTMLSelectElement).value);
  });
  el<HTMLSelectElement>("radio-week-start-day").addEventListener("change", (event) => {
    const weekday = Number((event.currentTarget as HTMLSelectElement).value);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return;
    const monday = startOfWeek(dateFromKey(radioWeekStartDate) ?? new Date());
    const weekdayOffset = weekday === 0 ? 6 : weekday - 1;
    monday.setDate(monday.getDate() + weekdayOffset);
    radioWeekStartDate = localDateKey(monday);
    saveRadioWeekStart();
    renderRadioBoard();
  });
  el<HTMLInputElement>("radio-station-search").addEventListener("input", renderRadioStations);
  el<HTMLButtonElement>("quran-verse-toggle-btn").addEventListener("click", () => {
    const visible = el("quran-verse-toggle-btn").getAttribute("aria-pressed") !== "true";
    setQuranVerseCardVisible(visible);
  });
  el("radio-repo-link").addEventListener("click", async (event) => {
    event.preventDefault();
    await tauri.core.invoke("open_external_url", { url: RADIO_REPO_URL });
  });

  el<HTMLSelectElement>("emirate-select").addEventListener("change", (e) => {
    if (!appState) return;
    appState.settings.emirate = (e.target as HTMLSelectElement).value;
    setStatus(`Switching location to ${appState.settings.emirate}...`);
    void saveSettings(appState.settings);
  });

  el("mute-btn").addEventListener("click", async () => {
    const muted = await tauri.core.invoke<boolean>("toggle_mute");
    if (appState) appState.settings.muted = muted;
    render();
    setStatus(muted ? "Audio muted" : "Audio unmuted");
  });

  el("sync-btn").addEventListener("click", async () => {
    setStatus("Syncing 7-day prayer schedule...");
    try {
      appState = await tauri.core.invoke<FrontendState>("sync_now");
      render();
      setStatus("Prayer times synced (7-day cache updated)");
    } catch (err) {
      setStatus(`Sync failed (using offline cache): ${String(err)}`);
    }
  });

  el("stop-adhan-btn").addEventListener("click", async () => {
    await tauri.core.invoke("stop_adhan");
    setStatus("Adhan stopped");
  });

  el<HTMLInputElement>("autostart-toggle").addEventListener("change", (e) => {
    if (!appState) return;
    appState.settings.auto_start = (e.target as HTMLInputElement).checked;
    void saveSettings(appState.settings);
  });

  el<HTMLSelectElement>("output-device-select").addEventListener("change", (e) => {
    if (!appState) return;
    const outputDevice = (e.target as HTMLSelectElement).value || null;
    void saveSettings({ ...appState.settings, output_device: outputDevice });
  });

  el<HTMLSelectElement>("reminder-select").addEventListener("change", (e) => {
    if (!appState) return;
    const val = (e.target as HTMLSelectElement).value;
    const customInput = el<HTMLInputElement>("reminder-custom");
    if (val === "custom") {
      customInput.classList.remove("hidden");
      appState.settings.reminder_minutes = Math.max(1, Number(customInput.value) || 5);
    } else {
      customInput.classList.add("hidden");
      appState.settings.reminder_minutes = Number(val);
    }
    void saveSettings(appState.settings);
  });

  el<HTMLInputElement>("reminder-custom").addEventListener("change", (e) => {
    if (!appState) return;
    const mins = Math.max(1, Math.min(120, Number((e.target as HTMLInputElement).value) || 5));
    appState.settings.reminder_minutes = mins;
    void saveSettings(appState.settings);
  });

  // Info (i) modal
  el("info-btn").addEventListener("click", () => {
    el("info-modal").classList.remove("hidden");
  });
  el("update-notice-link").addEventListener("click", async () => {
    const releaseUrl = availableReleaseUrl ?? RELEASES_PAGE_URL;
    dismissUpdateNotice();
    try {
      await tauri.core.invoke("open_external_url", { url: releaseUrl });
    } catch (error) {
      setStatus(`Could not open the GitHub release page: ${String(error)}`);
    }
  });
  el("update-notice-close").addEventListener("click", dismissUpdateNotice);
  el("close-info-modal").addEventListener("click", () => {
    el("info-modal").classList.add("hidden");
  });
  el("repo-link").addEventListener("click", async (e) => {
    e.preventDefault();
    await tauri.core.invoke("open_external_url", { url: REPO_URL });
  });
  el("api-official-link").addEventListener("click", async (e) => {
    e.preventDefault();
    await tauri.core.invoke("open_external_url", { url: API_OFFICIAL_URL });
  });
  el("aladhan-link").addEventListener("click", async (e) => {
    e.preventDefault();
    await tauri.core.invoke("open_external_url", { url: ALADHAN_URL });
  });
  el("radio-credit-link").addEventListener("click", async (e) => {
    e.preventDefault();
    await tauri.core.invoke("open_external_url", { url: RADIO_REPO_URL });
  });
  el("quran-credit-link").addEventListener("click", async (e) => {
    e.preventDefault();
    await tauri.core.invoke("open_external_url", { url: QURAN_REPO_URL });
  });
  el("quran-verse-credit-link").addEventListener("click", async (e) => {
    e.preventDefault();
    await tauri.core.invoke("open_external_url", { url: MULTILINGUAL_QURAN_REPO_URL });
  });
  el("quran-verse-retry").addEventListener("click", () => {
    dailyVerseDate = "";
    void renderDailyVerse();
  });

  // API & Fallback modal
  el("api-settings-btn").addEventListener("click", () => {
    el("api-modal").classList.remove("hidden");
  });
  el("close-api-modal").addEventListener("click", () => {
    el("api-modal").classList.add("hidden");
  });
  el<HTMLSelectElement>("language-select").addEventListener("change", (e) => {
    if (!appState) return;
    appState.settings.language = (e.target as HTMLSelectElement).value === "ar" ? "ar" : "en";
    void saveSettings(appState.settings);
  });
  el("pick-global-fallback").addEventListener("click", async () => {
    const picked = await tauri.core.invoke<string | null>("pick_audio_file");
    if (picked && appState) {
      appState.settings.global_fallback_file = picked;
      el("global-fallback-name").textContent = fileBasename(picked);
    }
  });
  el("download-default-audio").addEventListener("click", () => {
    void downloadDefaultAudio();
  });
  el<HTMLSelectElement>("api-provider-select").addEventListener("change", (event) => {
    if (!appState) return;
    appState.settings.api_provider =
      (event.currentTarget as HTMLSelectElement).value as PrayerApiProvider;
    renderApiProviderFields();
  });
  el("save-api-settings").addEventListener("click", async () => {
    if (!appState) return;
    appState.settings.api_provider =
      el<HTMLSelectElement>("api-provider-select").value as PrayerApiProvider;
    appState.settings.api_url = el<HTMLInputElement>("api-custom-url-input").value.trim();
    appState.settings.api_key = el<HTMLInputElement>("api-key-input").value.trim();
    el("api-modal").classList.add("hidden");
    await saveSettings(appState.settings);
    setStatus(text().saved);
  });
}

async function init(): Promise<void> {
  bindEvents();
  appState = await tauri.core.invoke<FrontendState>("get_state");
  loadRadioSchedule();
  loadRadioWeekStart();
  loadRadioFadeSettings();
  await refreshOutputDevices();
  render();
  void checkForUpdates();
  void loadCurrentCountryLocations();
  renderRadioWeekStartControls();
  renderRadioBoard();

  if (!appState.settings.default_audio_prompted) {
    const downloadNow = window.confirm(text().firstRunPrompt);
    appState.settings.default_audio_prompted = true;
    try {
      appState = await tauri.core.invoke<FrontendState>("update_settings", {
        newSettings: appState.settings,
      });
      render();
    } catch (err) {
      setStatus(`Save error: ${String(err)}`);
    }
    if (downloadNow) {
      await downloadDefaultAudio();
    } else {
      setStatus(text().skippedDownload);
    }
  }

  await tauri.event.listen("state-updated", async () => {
    appState = await tauri.core.invoke<FrontendState>("get_state");
    // Avoid clobbering an active text input while the user is typing
    if (document.activeElement?.tagName === "INPUT") {
      updateCountdown();
      return;
    }
    render();
  });

  window.addEventListener("focus", () => {
    void refreshOutputDevices();
  });
  setInterval(() => {
    void refreshOutputDevices();
  }, 10_000);
  setInterval(updateCountdown, 1000);
  setInterval(renderDailyVerse, 60_000);
  void checkRadioSchedule();
  setInterval(() => {
    void checkRadioSchedule();
  }, 1000);
  setInterval(() => {
    if (radioVolumeRamp) updateRadioVolume(Date.now());
  }, 100);
}

window.addEventListener("DOMContentLoaded", () => {
  void init();
});
