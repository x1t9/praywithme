use crate::storage::{AppSettings, DayPrayerTimes};
use chrono::{Duration as ChronoDuration, Local, NaiveDate};
use serde_json::Value;
use std::net::SocketAddr;
use std::time::Duration;
use tokio::net::TcpStream;

/// Fast connectivity check using short TCP handshake timeouts.
pub async fn check_internet() -> bool {
    let targets: [SocketAddr; 2] = [
        "1.1.1.1:443".parse().unwrap(),
        "8.8.8.8:53".parse().unwrap(),
    ];
    for addr in targets {
        if tokio::time::timeout(Duration::from_secs(2), TcpStream::connect(addr))
            .await
            .map(|r| r.is_ok())
            .unwrap_or(false)
        {
            return true;
        }
    }
    false
}

/// Fetch a 7-day rolling schedule of UAE prayer times.
///
/// Primary: UAE Federal Authority (Awqaf UAE) API via `api.government.ae`
/// using `settings.api_url` and `settings.api_key`.
/// Fallback: If `api_key` is not yet configured, falls back to Aladhan UAE
/// (method 16 - Dubai/Awqaf) so the app works immediately out of the box.
pub async fn fetch_7day_schedule(settings: &AppSettings) -> Result<Vec<DayPrayerTimes>, String> {
    if !check_internet().await {
        return Err("No internet connection available".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    if !settings.api_key.trim().is_empty() && !settings.api_url.trim().is_empty() {
        return fetch_from_awqaf(&client, settings).await;
    }

    fetch_aladhan_uae_fallback(&client, &settings.emirate).await
}

async fn fetch_from_awqaf(
    client: &reqwest::Client,
    settings: &AppSettings,
) -> Result<Vec<DayPrayerTimes>, String> {
    let today = Local::now().date_naive();
    let end_date = today + ChronoDuration::days(6);

    let resp = client
        .get(settings.api_url.trim())
        .header(
            "Authorization",
            format!("Bearer {}", settings.api_key.trim()),
        )
        .header("x-api-key", settings.api_key.trim())
        .header("Accept", "application/json")
        .query(&[
            ("emirate", settings.emirate.as_str()),
            ("city", settings.emirate.as_str()),
            ("from", &today.format("%Y-%m-%d").to_string()),
            ("to", &end_date.format("%Y-%m-%d").to_string()),
            ("days", "7"),
        ])
        .send()
        .await
        .map_err(|e| format!("Awqaf API request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Awqaf API returned HTTP {}", resp.status()));
    }

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse Awqaf JSON: {e}"))?;

    parse_awqaf_response(&json, today)
}

/// ============================================================================
/// AWQAF UAE JSON FIELD MAPPING
/// ============================================================================
/// Once you copy your exact response payload from `api.government.ae`, adjust
/// the candidate field names below if your endpoint uses different keys.
/// Currently supports:
///   - Top-level array: `[ { ... }, ... ]`
///   - Wrapped arrays: `{ "data": [...] }`, `{ "result": [...] }`,
///     `{ "prayerTimes": [...] }`, `{ "items": [...] }`
///   - Single-day object wrapped or unwrapped
/// ============================================================================
fn parse_awqaf_response(
    json: &Value,
    start_date: NaiveDate,
) -> Result<Vec<DayPrayerTimes>, String> {
    let items: Vec<&Value> = if let Some(arr) = json.as_array() {
        arr.iter().collect()
    } else if let Some(arr) = json.get("data").and_then(|v| v.as_array()) {
        arr.iter().collect()
    } else if let Some(arr) = json.get("result").and_then(|v| v.as_array()) {
        arr.iter().collect()
    } else if let Some(arr) = json.get("prayerTimes").and_then(|v| v.as_array()) {
        arr.iter().collect()
    } else if let Some(arr) = json.get("items").and_then(|v| v.as_array()) {
        arr.iter().collect()
    } else if let Some(obj) = json.get("data").filter(|v| v.is_object()) {
        vec![obj]
    } else if json.is_object() {
        vec![json]
    } else {
        return Err("Unrecognized Awqaf JSON structure".to_string());
    };

    let mut days = Vec::new();
    for (idx, item) in items.iter().take(7).enumerate() {
        let fallback_date = (start_date + ChronoDuration::days(idx as i64))
            .format("%Y-%m-%d")
            .to_string();

        let date = pick_str(item, &["date", "prayerDate", "gregorianDate", "gDate"])
            .and_then(|s| normalize_date(&s))
            .unwrap_or(fallback_date);

        let fajr = pick_time(item, &["fajr", "Fajr", "fajrTime"])?;
        let dhuhr = pick_time(item, &["dhuhr", "Dhuhr", "zuhr", "Zuhr", "dhuhrTime"])?;
        let asr = pick_time(item, &["asr", "Asr", "asrTime"])?;
        let maghrib = pick_time(item, &["maghrib", "Maghrib", "maghribTime"])?;
        let isha = pick_time(item, &["isha", "Isha", "ishaTime"])?;

        days.push(DayPrayerTimes {
            date,
            fajr,
            dhuhr,
            asr,
            maghrib,
            isha,
        });
    }

    if days.is_empty() {
        return Err("Awqaf API returned 0 prayer days".to_string());
    }
    Ok(days)
}

/// Fallback 7-day fetcher using UAE/Dubai calculation method (method=16) when
/// no `api.government.ae` API key has been configured yet.
async fn fetch_aladhan_uae_fallback(
    client: &reqwest::Client,
    emirate: &str,
) -> Result<Vec<DayPrayerTimes>, String> {
    let today = Local::now().date_naive();
    let mut days = Vec::with_capacity(7);

    for offset in 0..7 {
        let target = today + ChronoDuration::days(offset);
        let date_dd_mm_yyyy = target.format("%d-%m-%Y").to_string();
        let url = format!("https://api.aladhan.com/v1/timingsByCity/{date_dd_mm_yyyy}");

        let resp = client
            .get(&url)
            .query(&[
                ("city", emirate),
                ("country", "United Arab Emirates"),
                ("method", "16"),
            ])
            .send()
            .await
            .map_err(|e| format!("Fallback prayer API request failed: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!(
                "Fallback prayer API returned HTTP {}",
                resp.status()
            ));
        }

        let json: Value = resp
            .json()
            .await
            .map_err(|e| format!("Failed to parse fallback JSON: {e}"))?;

        let timings = json
            .get("data")
            .and_then(|d| d.get("timings"))
            .ok_or_else(|| "Missing data.timings in fallback response".to_string())?;

        days.push(DayPrayerTimes {
            date: target.format("%Y-%m-%d").to_string(),
            fajr: pick_time(timings, &["Fajr"])?,
            dhuhr: pick_time(timings, &["Dhuhr"])?,
            asr: pick_time(timings, &["Asr"])?,
            maghrib: pick_time(timings, &["Maghrib"])?,
            isha: pick_time(timings, &["Isha"])?,
        });
    }

    Ok(days)
}

fn pick_str<'a>(obj: &'a Value, keys: &[&str]) -> Option<String> {
    for key in keys {
        if let Some(s) = obj.get(*key).and_then(|v| v.as_str()) {
            let trimmed = s.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn pick_time(obj: &Value, keys: &[&str]) -> Result<String, String> {
    let raw = pick_str(obj, keys)
        .ok_or_else(|| format!("Missing prayer time field (tried {:?})", keys))?;
    normalize_time_hhmm(&raw)
        .ok_or_else(|| format!("Invalid prayer time format '{}' for {:?}", raw, keys))
}

/// Normalizes strings like "05:14", "05:14:00", "5:14 AM", "03:45 PM", or "15:45 (+04)" -> "HH:MM".
fn normalize_time_hhmm(raw: &str) -> Option<String> {
    let upper = raw.trim().to_uppercase();
    let is_pm = upper.contains("PM");
    let is_am = upper.contains("AM");

    let time_part: String = upper
        .chars()
        .take_while(|c| c.is_ascii_digit() || *c == ':')
        .collect();
    let mut parts = time_part.split(':');
    let mut hour: u32 = parts.next()?.parse().ok()?;
    let min: u32 = parts.next()?.parse().ok()?;

    if is_pm && hour < 12 {
        hour += 12;
    } else if is_am && hour == 12 {
        hour = 0;
    }

    if hour > 23 || min > 59 {
        return None;
    }
    Some(format!("{hour:02}:{min:02}"))
}

fn normalize_date(raw: &str) -> Option<String> {
    let s = raw.trim().split('T').next()?.trim();
    if NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok() {
        return Some(s.to_string());
    }
    if let Ok(d) = NaiveDate::parse_from_str(s, "%d-%m-%Y") {
        return Some(d.format("%Y-%m-%d").to_string());
    }
    if let Ok(d) = NaiveDate::parse_from_str(s, "%d/%m/%Y") {
        return Some(d.format("%Y-%m-%d").to_string());
    }
    None
}
