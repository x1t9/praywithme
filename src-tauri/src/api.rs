use crate::storage::{AppSettings, DayPrayerTimes, PrayerApiProvider, DEFAULT_AWQAF_API_URL};
use chrono::{Duration as ChronoDuration, Local, NaiveDate};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::net::SocketAddr;
use std::time::Duration;
use tokio::net::TcpStream;

#[derive(Debug, Serialize)]
pub struct LocationOption {
    pub value: String,
    pub label: String,
}

#[derive(Deserialize)]
struct CountriesNowResponse {
    #[serde(default)]
    error: bool,
    msg: Option<String>,
    data: Option<CountriesNowData>,
}

#[derive(Deserialize)]
struct CountriesNowData {
    capital: Option<String>,
    states: Option<Vec<CountriesNowState>>,
}

#[derive(Deserialize)]
struct CountriesNowState {
    name: String,
}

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

pub async fn fetch_country_areas(country: &str) -> Result<Vec<LocationOption>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Location lookup client error: {e}"))?;

    let (states_data, capital_data) = tokio::try_join!(
        fetch_countriesnow_data(&client, "states", country),
        fetch_countriesnow_data(&client, "capital", country),
    )?;
    let mut options = Vec::new();
    if let Some(capital) = capital_data.capital.map(|value| value.trim().to_string()) {
        if !capital.is_empty() {
            options.push(LocationOption {
                label: format!("{capital} (Capital)"),
                value: capital,
            });
        }
    }

    for state in states_data.states.unwrap_or_default() {
        let name = state.name.trim();
        if !name.is_empty() && !options.iter().any(|option| option.value == name) {
            options.push(LocationOption {
                value: name.to_string(),
                label: name.to_string(),
            });
        }
    }

    if options.is_empty() {
        return Err(format!("No areas were found for {country}."));
    }
    Ok(options)
}

async fn fetch_countriesnow_data(
    client: &reqwest::Client,
    endpoint: &str,
    country: &str,
) -> Result<CountriesNowData, String> {
    let response = client
        .post(format!(
            "https://countriesnow.space/api/v0.1/countries/{endpoint}"
        ))
        .json(&serde_json::json!({ "country": country }))
        .send()
        .await
        .map_err(|e| format!("Location lookup request failed: {e}"))?;
    let status = response.status();
    let result: CountriesNowResponse = response
        .json()
        .await
        .map_err(|e| format!("Failed to parse location lookup response: {e}"))?;
    if !status.is_success() || result.error {
        return Err(result
            .msg
            .unwrap_or_else(|| format!("Location lookup returned HTTP {status}.")));
    }
    result
        .data
        .ok_or_else(|| "Location lookup returned no data.".to_string())
}

/// Fetch a 7-day schedule using the provider selected for the country.
pub async fn fetch_7day_schedule(settings: &AppSettings) -> Result<Vec<DayPrayerTimes>, String> {
    if !check_internet().await {
        return Err("No internet connection available".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(12))
        .build()
        .map_err(|e| format!("HTTP client error: {e}"))?;

    match effective_api_provider(settings) {
        PrayerApiProvider::Awqaf => {
            fetch_from_api_endpoint(&client, settings, DEFAULT_AWQAF_API_URL, "Awqaf").await
        }
        PrayerApiProvider::Custom => {
            if settings.api_url.trim().is_empty() {
                return Err("Enter a custom API URL or select another provider.".to_string());
            }
            fetch_from_api_endpoint(&client, settings, &settings.api_url, "Custom").await
        }
        PrayerApiProvider::Aladhan => {
            fetch_aladhan_schedule(&client, &settings.emirate, &settings.quran_country_code).await
        }
    }
}

fn effective_api_provider(settings: &AppSettings) -> PrayerApiProvider {
    if settings.api_provider == PrayerApiProvider::Custom {
        PrayerApiProvider::Custom
    } else if settings.quran_country_code == "AE" && !settings.api_key.trim().is_empty() {
        PrayerApiProvider::Awqaf
    } else {
        PrayerApiProvider::Aladhan
    }
}

async fn fetch_from_api_endpoint(
    client: &reqwest::Client,
    settings: &AppSettings,
    endpoint: &str,
    provider_name: &str,
) -> Result<Vec<DayPrayerTimes>, String> {
    let today = Local::now().date_naive();
    let end_date = today + ChronoDuration::days(6);

    let mut request = client
        .get(endpoint.trim())
        .header("Accept", "application/json")
        .query(&[
            ("emirate", settings.emirate.as_str()),
            ("city", settings.emirate.as_str()),
            ("from", &today.format("%Y-%m-%d").to_string()),
            ("to", &end_date.format("%Y-%m-%d").to_string()),
            ("days", "7"),
        ]);
    if !settings.api_key.trim().is_empty() {
        request = request
            .header(
                "Authorization",
                format!("Bearer {}", settings.api_key.trim()),
            )
            .header("x-api-key", settings.api_key.trim());
    }
    let resp = request
        .send()
        .await
        .map_err(|e| format!("{provider_name} API request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "{provider_name} API returned HTTP {}",
            resp.status()
        ));
    }

    let json: Value = resp
        .json()
        .await
        .map_err(|e| format!("Failed to parse {provider_name} JSON: {e}"))?;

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

/// Fetch a 7-day schedule from Aladhan for the selected area and country.
async fn fetch_aladhan_schedule(
    client: &reqwest::Client,
    area: &str,
    country_code: &str,
) -> Result<Vec<DayPrayerTimes>, String> {
    let today = Local::now().date_naive();
    let mut days = Vec::with_capacity(7);
    let address = format!("{area}, {country_code}");
    let method = if country_code == "AE" { "16" } else { "3" };

    for offset in 0..7 {
        let target = today + ChronoDuration::days(offset);
        let date_dd_mm_yyyy = target.format("%d-%m-%Y").to_string();
        let url = format!("https://api.aladhan.com/v1/timingsByAddress/{date_dd_mm_yyyy}");

        let resp = client
            .get(&url)
            .query(&[("address", address.as_str()), ("method", method)])
            .send()
            .await
            .map_err(|e| format!("Aladhan API request failed: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("Aladhan API returned HTTP {}", resp.status()));
        }

        let json: Value = resp
            .json()
            .await
            .map_err(|e| format!("Failed to parse Aladhan JSON: {e}"))?;

        let timings = json
            .get("data")
            .and_then(|d| d.get("timings"))
            .ok_or_else(|| "Missing data.timings in Aladhan response".to_string())?;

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

#[cfg(test)]
mod tests {
    use super::effective_api_provider;
    use crate::storage::{AppSettings, PrayerApiProvider};

    #[test]
    fn uses_awqaf_for_uae_when_a_key_is_configured() {
        let mut settings = AppSettings::default();
        settings.api_key = "configured".to_string();

        assert_eq!(effective_api_provider(&settings), PrayerApiProvider::Awqaf);
    }

    #[test]
    fn uses_aladhan_for_non_uae_countries() {
        let mut settings = AppSettings::default();
        settings.quran_country_code = "US".to_string();
        settings.api_provider = PrayerApiProvider::Awqaf;
        settings.api_key = "configured".to_string();

        assert_eq!(
            effective_api_provider(&settings),
            PrayerApiProvider::Aladhan
        );
    }

    #[test]
    fn uses_aladhan_for_uae_when_no_awqaf_key_is_configured() {
        let settings = AppSettings::default();

        assert_eq!(
            effective_api_provider(&settings),
            PrayerApiProvider::Aladhan
        );
    }

    #[test]
    fn preserves_custom_api_selection_for_any_country() {
        let mut settings = AppSettings::default();
        settings.api_provider = PrayerApiProvider::Custom;

        assert_eq!(effective_api_provider(&settings), PrayerApiProvider::Custom);
    }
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
