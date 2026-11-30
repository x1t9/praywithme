type PrayerName = "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
type AudioSourceType = "you_tube" | "local_file";

interface PrayerAudioConfig {
  enabled: boolean;
  source_type: AudioSourceType;
  youtube_url: string;
  local_file_path: string;
  fallback_file_path: string;
}

interface AppSettings {
  emirate: string;
  language: "en" | "ar";
  default_audio_prompted: boolean;
  api_url: string;
  api_key: string;
  muted: boolean;
  auto_start: boolean;
  reminder_minutes: number;
  global_fallback_file: string;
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
  last_synced_at: string | null;
  days: DayPrayerTimes[];
}

interface FrontendState {
  settings: AppSettings;
  cache: PrayerCache;
  is_playing: boolean;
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
const REPO_URL = "https://github.com/x1t9/praywithme";
const API_OFFICIAL_URL = "https://api.government.ae";

const TEXT = {
  en: {
    nextPrayer: "Next Prayer",
    stopAdhan: "■ Stop Adhan",
    notify: "Notify:",
    selectEmirate: "Select UAE Emirate",
    mute: "Mute / Unmute",
    sync: "Sync Prayer Times",
    apiSettings: "API & Fallback Settings",
    reminderTitle: "Popup notification before prayer",
    autostartTitle: "Launch automatically on OS startup",
    close: "Close",
    off: "Off",
    custom: "Custom",
    autoStart: "Auto-start",
    about: "About PrayWithMe",
    gift: "A gift for islamic firends from x1t9",
    dataProvider: "Data Provider",
    dataCredit: "Credit to <strong>Federal Authority (Awqaf UAE)</strong> for providing the <strong>Awqaf Prayer Timings API</strong>, United Arab Emirates.",
    lastAccess: "Last Access Time",
    updates: "Updates",
    apiOfficial: "API Official Link",
    settings: "Settings",
    language: "Interface language",
    apiUrl: "Awqaf API URL",
    apiKey: "API Key (api.government.ae)",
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
    online: "Online (YouTube)",
    offline: "Offline Play",
    fallbackButton: "Fallback",
    noAudio: "No .mp3 / .wav selected",
    test: (prayer: string) => `Test ${prayer} Adhan`,
    enable: (prayer: string) => `Enable ${prayer}`,
    emirates: ["Abu Dhabi", "Dubai", "Sharjah", "Ajman", "Umm Al Quwain", "Ras Al Khaimah", "Fujairah"],
  },
  ar: {
    nextPrayer: "الصلاة القادمة",
    stopAdhan: "■ إيقاف الأذان",
    notify: "تنبيه:",
    selectEmirate: "اختر إمارة في الإمارات",
    mute: "كتم الصوت / إلغاء الكتم",
    sync: "مزامنة مواقيت الصلاة",
    apiSettings: "إعدادات الواجهة والملفات الاحتياطية",
    reminderTitle: "إشعار منبثق قبل الصلاة",
    autostartTitle: "التشغيل تلقائياً عند بدء النظام",
    close: "إغلاق",
    off: "إيقاف",
    custom: "مخصص",
    autoStart: "التشغيل عند بدء النظام",
    about: "حول PrayWithMe",
    gift: "هدية للأصدقاء المسلمين من x1t9",
    dataProvider: "مزود البيانات",
    dataCredit: "الشكر لـ <strong>الهيئة العامة للشؤون الإسلامية والأوقاف</strong> على توفير <strong>واجهة مواقيت الصلاة</strong>، الإمارات العربية المتحدة.",
    lastAccess: "آخر مزامنة",
    updates: "التحديثات",
    apiOfficial: "رابط الواجهة الرسمي",
    settings: "الإعدادات",
    language: "لغة الواجهة",
    apiUrl: "رابط واجهة الأوقاف",
    apiKey: "مفتاح الواجهة (api.government.ae)",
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
    online: "عبر الإنترنت (YouTube)",
    offline: "تشغيل دون اتصال",
    fallbackButton: "احتياطي",
    noAudio: "لم يتم اختيار ملف .mp3 / .wav",
    test: (prayer: string) => `اختبار أذان ${prayer}`,
    enable: (prayer: string) => `تفعيل ${prayer}`,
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

function el<T extends HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

function setStatus(msg: string): void {
  el("status-bar").textContent = msg;
}

function text() {
  return TEXT[appState?.settings.language === "ar" ? "ar" : "en"];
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
  el<HTMLSelectElement>("emirate-select").title = copy.selectEmirate;
  el("mute-btn").setAttribute("title", copy.mute);
  el("sync-btn").setAttribute("title", copy.sync);
  el("api-settings-btn").setAttribute("title", copy.apiSettings);
  document.querySelectorAll<HTMLElement>(".control-group").forEach((label) => {
    label.title = copy.reminderTitle;
  });
  document.querySelectorAll<HTMLElement>(".autostart-label").forEach((label) => {
    label.title = copy.autostartTitle;
  });
  document.querySelectorAll<HTMLButtonElement>(".close-btn").forEach((button) => {
    button.setAttribute("aria-label", copy.close);
  });
  el("info-modal-title").textContent = copy.about;
  el("credit-gift").textContent = copy.gift;
  el("data-provider-label").textContent = copy.dataProvider;
  el("last-access-label").textContent = copy.lastAccess;
  el("updates-label").textContent = copy.updates;
  el("api-official-label").textContent = copy.apiOfficial;
  el("api-modal-title").textContent = copy.settings;
  el("language-label").textContent = copy.language;
  el("api-url-label").textContent = copy.apiUrl;
  el("api-key-label").textContent = copy.apiKey;
  el("global-fallback-label").textContent = copy.fallback;
  el("download-audio-label").textContent = copy.downloadAudio;
  el("download-default-audio").textContent = copy.downloadAudioButton;
  el("save-api-settings").textContent = copy.save;
  el("pick-global-fallback").textContent = copy.browse;
  el<HTMLInputElement>("api-key-input").placeholder = copy.apiKeyPlaceholder;
  el("repo-link").textContent = REPO_URL;
  el<HTMLSelectElement>("language-select").value = arabic ? "ar" : "en";
  el<HTMLSelectElement>("language-select").querySelector('option[value="en"]')!.textContent =
    arabic ? "الإنجليزية" : "English";
  el<HTMLSelectElement>("language-select").querySelector('option[value="ar"]')!.textContent =
    arabic ? "العربية" : "Arabic";
  el<HTMLSelectElement>("emirate-select").querySelectorAll("option").forEach((option, index) => {
    option.textContent = copy.emirates[index] ?? option.value;
  });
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

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getTodayTimes(): DayPrayerTimes | undefined {
  if (!appState) return undefined;
  const today = todayIso();
  return appState.cache.days.find((d) => d.date === today) ?? appState.cache.days[0];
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

function formatHeaderCountdown(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const remaining = hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${minutes}:${String(seconds).padStart(2, "0")}`;
  return appState?.settings.language === "ar" ? `بعد ${remaining} ث` : `in ${remaining} sec`;
}

function updateCountdown(): void {
  const day = getTodayTimes();
  const next = computeNextPrayer(day);
  if (!next) {
    el("next-prayer-name").textContent = "--";
    el("next-prayer-at").textContent = "--:--";
    el("countdown-timer").textContent = "--:--:--";
    el("brand-countdown").textContent = "PrayWithMe";
    return;
  }
  const name = localizedPrayer(next.name);
  el("next-prayer-name").textContent = name;
  el("next-prayer-at").textContent = next.time;
  el("countdown-timer").textContent = formatCountdown(next.secondsLeft);
  el("brand-countdown").textContent = `${name} ${formatHeaderCountdown(next.secondsLeft)}`;
}

async function saveSettings(nextSettings: AppSettings): Promise<void> {
  try {
    appState = await tauri.core.invoke<FrontendState>("update_settings", {
      newSettings: nextSettings,
    });
    render();
  } catch (err) {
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

    // Bottom row: YouTube URL + fallback picker OR Local file picker
    const bottom = document.createElement("div");
    bottom.className = "prayer-bottom";

    if (cfg.source_type === "you_tube") {
      const ytInput = document.createElement("input");
      ytInput.type = "text";
      ytInput.className = "yt-input";
      ytInput.placeholder = DEFAULT_YOUTUBE_URL;
      ytInput.value = cfg.youtube_url || DEFAULT_YOUTUBE_URL;
      ytInput.addEventListener("change", () => {
        if (!appState) return;
        appState.settings.prayers[prayer].youtube_url = ytInput.value.trim() || DEFAULT_YOUTUBE_URL;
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

      bottom.append(ytInput, fbBtn);
    } else {
      const fileChip = document.createElement("span");
      fileChip.className = "file-chip";
      fileChip.textContent = cfg.local_file_path ? fileBasename(cfg.local_file_path) : text().noAudio;
      fileChip.title = cfg.local_file_path || "";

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

function render(): void {
  if (!appState) return;
  const { settings, cache } = appState;
  applyLanguage();

  el<HTMLSelectElement>("emirate-select").value = settings.emirate;

  const muteBtn = el("mute-btn");
  muteBtn.textContent = settings.muted ? "🔇" : "🔊";
  muteBtn.classList.toggle("muted", settings.muted);

  el<HTMLInputElement>("autostart-toggle").checked = settings.auto_start;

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

  el<HTMLInputElement>("api-url-input").value = settings.api_url;
  el<HTMLInputElement>("api-key-input").value = settings.api_key;
  el("api-url-input").classList.add("api-default-input");
  el("api-key-input").classList.add("api-default-input");
  el("global-fallback-name").textContent = settings.global_fallback_file
    ? fileBasename(settings.global_fallback_file)
    : text().none;

  renderPrayers();
  updateCountdown();
}

function bindEvents(): void {
  el<HTMLSelectElement>("emirate-select").addEventListener("change", (e) => {
    if (!appState) return;
    appState.settings.emirate = (e.target as HTMLSelectElement).value;
    setStatus(`Switching to ${appState.settings.emirate}...`);
    void saveSettings(appState.settings);
  });

  el("mute-btn").addEventListener("click", async () => {
    const muted = await tauri.core.invoke<boolean>("toggle_mute");
    if (appState) appState.settings.muted = muted;
    render();
    setStatus(muted ? "Audio muted" : "Audio unmuted");
  });

  el("sync-btn").addEventListener("click", async () => {
    setStatus("Syncing 7-day UAE prayer schedule...");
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
  el("save-api-settings").addEventListener("click", async () => {
    if (!appState) return;
    appState.settings.api_url = el<HTMLInputElement>("api-url-input").value.trim();
    appState.settings.api_key = el<HTMLInputElement>("api-key-input").value.trim();
    el("api-modal").classList.add("hidden");
    await saveSettings(appState.settings);
    setStatus(text().saved);
  });
}

async function init(): Promise<void> {
  bindEvents();
  appState = await tauri.core.invoke<FrontendState>("get_state");
  render();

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

  setInterval(updateCountdown, 1000);
}

window.addEventListener("DOMContentLoaded", () => {
  void init();
});
