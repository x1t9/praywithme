# PrayWithMe

PrayWithMe is a lightweight desktop prayer-times and Adhan app with country-based area selection. It provides a rolling prayer schedule, notifications, configurable audio, and automatic startup.

## Download

Download the Windows installer from the [latest release](https://github.com/x1t9/praywithme/releases/latest).

## Build from source

Requirements: Node.js, Rust, and the platform prerequisites for [Tauri 2](https://tauri.app/start/prerequisites/).

```powershell
npm install
npx tauri build
```

Prayer times use Awqaf for the UAE when an API key is configured, and Aladhan
for other countries. UAE area choices are the seven emirates; other countries
load their capital and states from CountriesNow. Aladhan is used for the UAE
when no Awqaf API key is configured. A custom prayer-time API can be selected
as an override; custom endpoints should return a response compatible with the
supported Awqaf prayer-time format. The UAE government API key stays saved and
visible when Aladhan is selected. Adhan audio is included in `playlist/`.

Each prayer can use offline audio, YouTube, or a direct HTTP(S) audio link. Stream
links are saved per prayer and played from memory; if a link cannot be loaded,
the configured offline fallback is used.

## Quran playback

Use the Quran book icon beside the app name to configure automatic recitation after
the Adhan. Choose Standard 1 or Standard 2, limit recitations by minutes, enter
per-prayer surah lists such as `1,2,6-9`, or choose surahs individually. Automatic
playback is opt-in and requires local/offline Adhan audio so playback can continue
when the Adhan finishes.
Standard patterns display their per-prayer surah selections; editing one converts
the schedule to a custom pattern. Time-based playback defaults to 15 minutes per
prayer. Custom time and surah values are saved independently and retained when
switching playback modes.

Surah MP3s are downloaded on first use from the
[Quran surah-reciter release](https://github.com/Mohamedd-Ashraf/quran-surah-reciter-audio/releases/tag/surah-reciter-ar.mahermuaiqly)
and cached in the operating system's per-user PrayWithMe data folder under `quran`.
The Quran popup shows the source, cache folder, last fetch time, and can refresh
release metadata.

## Radio

Open the Radio control to browse radio providers and M3U stations from
[junguler/m3u-radio-music-playlists](https://github.com/junguler/m3u-radio-music-playlists).
Drag stations onto the seven-day board to create, move, duplicate, enable, or remove
playback time slots. Radio schedules are saved locally on the device; the provider
catalog and station playlists require an internet connection.
