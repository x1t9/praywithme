# PrayWithMe

PrayWithMe is a lightweight desktop prayer-times and Adhan app for the United Arab Emirates. It provides a rolling prayer schedule, notifications, configurable audio, and automatic startup.

## Download

Download the Windows installer from the [latest release](https://github.com/x1t9/praywithme/releases/latest).

## Build from source

Requirements: Node.js, Rust, and the platform prerequisites for [Tauri 2](https://tauri.app/start/prerequisites/).

```powershell
npm install
npx tauri build
```

The application uses UAE prayer-time data, with a fallback provider when the Awqaf API is not configured. Adhan audio is included in `playlist/`.
