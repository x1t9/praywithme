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
visible when Aladhan is selected. Adhan audio is included in `adhan/`.

Each prayer can use offline audio, YouTube, or a direct HTTP(S) audio link. Stream
links are saved per prayer and played from memory; if a link cannot be loaded,
the configured offline fallback is used.

## Quran playback

Use the Quran book icon or the app name beside it to configure automatic recitation after
the Adhan. Choose Standard 1, Standard 2, or Custom. In Custom mode, enter per-prayer surah
lists such as `1,2,6-9` or `all`, and set a playback limit in minutes. A limit of
`0` plays the selected surahs until they finish. Automatic playback is opt-in and requires local/offline Adhan audio so playback can continue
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

## Verse of the Day

The app displays one stable, randomly selected Quran verse per local day, including
the Arabic text and a translation. Bangladesh uses Bangla; Spanish-, French-,
Indonesian-, Russian-, Turkish-, and Chinese-speaking countries use their
corresponding translation where available. English is used for all other
countries, including Arabic-speaking countries. Verse translations are loaded
from [anisafifi/multilingual-quran](https://github.com/anisafifi/multilingual-quran).
Use the quote button beside the audio output selector to show or hide the verse card;
it is hidden by default.

## Radio

Open the Radio control to browse radio providers and M3U stations from
[junguler/m3u-radio-music-playlists](https://github.com/junguler/m3u-radio-music-playlists).
Selecting a provider loads and combines every `.m3u` playlist in its repository folder
into the searchable station list.
Drag stations onto the seven-day board to create time slots. If dragging is unavailable,
select a station and click a day to schedule it. Slots can then be moved, duplicated,
enabled, or removed. Set a start and end time for each slot; radio plays only during
enabled slots and stops when no slot is active. The week starts on Monday by default.
Radio fades out before prayer audio and resumes after Adhan/Quran playback; fade-out
lead time, resume delay, and fading transition duration can be adjusted in the Radio
window. The fading transition defaults to 3 seconds.
Schedules and fade settings are saved locally; the provider catalog and playlists
require an internet connection.
