//! Apple Health: reading the export of the Health app (iPhone: Health → profile picture → „Export All Health Data“ →
//! `export.zip`, inside `apple_health_export/export.xml`). The file can be hundreds of megabytes, so it is read as a
//! stream and boiled down to one entry per day (steps, active energy, distance, weight, body fat, resting heart rate,
//! sleep, what was eaten and drunk) plus the list of workouts.
//!
//! Health keeps the samples of every source (iPhone, Watch, apps); several sources often count the same steps. Health
//! itself picks one source per moment — here, per day, the source with the largest total wins (close to what the Health
//! app shows, never double counted).
//!
//! Also here: the small „bridge“ file an Apple Shortcut can write (`health-in.json`, see README), read into the same days.

use quick_xml::events::{BytesStart, Event};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::io::{BufRead, BufReader, Read};
use std::path::Path;

/// One day as Health saw it. Missing values are left out.
#[derive(Debug, Default, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Day {
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub steps: Option<f64>,
    /// Active energy burned, kcal.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub active_kcal: Option<f64>,
    /// Walking + running distance, km.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub distance_km: Option<f64>,
    /// The last weight of the day, kg.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub weight_kg: Option<f64>,
    /// Body fat, percent.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub body_fat: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub resting_hr: Option<f64>,
    /// Hours asleep in the night that ended on this day.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub sleep_h: Option<f64>,
    /// Eaten (logged in Health by other apps), kcal and grams.
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub kcal_in: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub protein: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub carbs: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub fat: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub water_ml: Option<f64>,
}

#[derive(Debug, Default, Clone, PartialEq, Serialize, Deserialize)]
pub struct Workout {
    /// Start as written by Health: "2024-01-15 07:30:00 +0100".
    pub start: String,
    pub date: String,
    /// The activity without the prefix: "TraditionalStrengthTraining", "Running" …
    pub kind: String,
    pub minutes: f64,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub kcal: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none", default)]
    pub km: Option<f64>,
    #[serde(default)]
    pub source: String,
}

#[derive(Debug, Default, Serialize)]
pub struct Import {
    pub days: BTreeMap<String, Day>,
    pub workouts: Vec<Workout>,
    /// How many samples were read.
    pub records: usize,
    pub sources: Vec<String>,
}

/* ---------------- Units ---------------- */

fn kcal(v: f64, unit: &str) -> Option<f64> {
    match unit { "kcal" | "Cal" | "cal_food" => Some(v), "kJ" => Some(v / 4.184), "cal" => Some(v / 1000.0), _ => None }
}
fn kg(v: f64, unit: &str) -> Option<f64> {
    match unit { "kg" => Some(v), "lb" => Some(v * 0.453_592_37), "g" => Some(v / 1000.0), "st" => Some(v * 6.350_293), _ => None }
}
fn km(v: f64, unit: &str) -> Option<f64> {
    match unit { "km" => Some(v), "m" => Some(v / 1000.0), "mi" => Some(v * 1.609_344), "ft" => Some(v * 0.000_304_8), "yd" => Some(v * 0.000_914_4), _ => None }
}
fn grams(v: f64, unit: &str) -> Option<f64> {
    match unit { "g" => Some(v), "mg" => Some(v / 1000.0), "kg" => Some(v * 1000.0), "oz" => Some(v * 28.349_5), _ => None }
}
fn ml(v: f64, unit: &str) -> Option<f64> {
    match unit { "mL" | "ml" => Some(v), "L" | "l" => Some(v * 1000.0), "fl_oz_us" => Some(v * 29.573_5), "fl_oz_imp" => Some(v * 28.413), "cup_us" => Some(v * 236.588), _ => None }
}
fn minutes(v: f64, unit: &str) -> f64 {
    match unit { "s" => v / 60.0, "h" | "hr" => v * 60.0, _ => v }
}

/// Seconds since 1970 of "2024-01-15 07:30:00 +0100" (only to measure lengths; None when it is not in that form).
pub fn epoch(s: &str) -> Option<i64> {
    let b = s.as_bytes();
    if b.len() < 19 { return None; }
    let num = |a: usize, z: usize| s.get(a..z)?.parse::<i64>().ok();
    let (y, mo, d) = (num(0, 4)?, num(5, 7)?, num(8, 10)?);
    let (h, mi, se) = (num(11, 13)?, num(14, 16)?, num(17, 19)?);
    // Days from the civil date (Howard Hinnant's algorithm).
    let y2 = if mo <= 2 { y - 1 } else { y };
    let era = y2.div_euclid(400);
    let yoe = y2 - era * 400;
    let doy = (153 * (mo + if mo > 2 { -3 } else { 9 }) + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let days = era * 146_097 + doe - 719_468;
    let mut t = days * 86_400 + h * 3600 + mi * 60 + se;
    if let Some(z) = s.get(20..25) {
        let sign = if z.starts_with('-') { -1 } else { 1 };
        if let (Some(zh), Some(zm)) = (z.get(1..3).and_then(|x| x.parse::<i64>().ok()), z.get(3..5).and_then(|x| x.parse::<i64>().ok())) {
            t -= sign * (zh * 3600 + zm * 60);
        }
    }
    Some(t)
}

fn date_of(s: &str) -> Option<String> {
    let d = s.get(0..10)?;
    (d.as_bytes()[4] == b'-' && d.as_bytes()[7] == b'-').then(|| d.to_string())
}

/* ---------------- Collecting ---------------- */

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)]
enum Sum { Steps, Active, Distance, KcalIn, Protein, Carbs, Fat, Water, Sleep }

#[derive(Default)]
struct Collect {
    /// (day, metric) → source → total
    sums: HashMap<(String, Sum), HashMap<String, f64>>,
    /// day → (time, kg)
    weight: HashMap<String, (i64, f64)>,
    fat: HashMap<String, (i64, f64)>,
    hr: HashMap<String, (f64, u32)>,
    workouts: Vec<Workout>,
    records: usize,
    sources: BTreeMap<String, ()>,
}

impl Collect {
    fn add(&mut self, day: String, m: Sum, source: &str, v: f64) {
        if !v.is_finite() || v < 0.0 { return; }
        *self.sums.entry((day, m)).or_default().entry(source.to_string()).or_default() += v;
    }

    fn record(&mut self, a: &HashMap<String, String>) {
        let get = |k: &str| a.get(k).map(String::as_str).unwrap_or("");
        let ty = get("type");
        let source = get("sourceName");
        let (start, end) = (get("startDate"), get("endDate"));
        let Some(day) = date_of(start) else { return };
        self.records += 1;
        if !source.is_empty() && !self.sources.contains_key(source) { self.sources.insert(source.to_string(), ()); }
        if ty == "HKCategoryTypeIdentifierSleepAnalysis" {
            // Only time actually asleep (not "in bed" / "awake"); counted for the day the night ended.
            if !get("value").contains("Asleep") { return; }
            if let (Some(a), Some(b), Some(d)) = (epoch(start), epoch(end), date_of(end)) {
                if b > a { self.add(d, Sum::Sleep, source, (b - a) as f64 / 3600.0); }
            }
            return;
        }
        let Ok(v) = get("value").parse::<f64>() else { return };
        let unit = get("unit");
        let when = epoch(start).unwrap_or(0);
        let short = ty.trim_start_matches("HKQuantityTypeIdentifier");
        match short {
            "StepCount" => self.add(day, Sum::Steps, source, v),
            "ActiveEnergyBurned" => if let Some(x) = kcal(v, unit) { self.add(day, Sum::Active, source, x) },
            "DistanceWalkingRunning" => if let Some(x) = km(v, unit) { self.add(day, Sum::Distance, source, x) },
            "DietaryEnergyConsumed" => if let Some(x) = kcal(v, unit) { self.add(day, Sum::KcalIn, source, x) },
            "DietaryProtein" => if let Some(x) = grams(v, unit) { self.add(day, Sum::Protein, source, x) },
            "DietaryCarbohydrates" => if let Some(x) = grams(v, unit) { self.add(day, Sum::Carbs, source, x) },
            "DietaryFatTotal" => if let Some(x) = grams(v, unit) { self.add(day, Sum::Fat, source, x) },
            "DietaryWater" => if let Some(x) = ml(v, unit) { self.add(day, Sum::Water, source, x) },
            "BodyMass" => if let Some(x) = kg(v, unit) {
                let e = self.weight.entry(day).or_insert((when, x));
                if when >= e.0 { *e = (when, x); }
            },
            "BodyFatPercentage" => {
                let pct = if unit == "%" && v <= 1.0 { v * 100.0 } else { v };
                let e = self.fat.entry(day).or_insert((when, pct));
                if when >= e.0 { *e = (when, pct); }
            }
            "RestingHeartRate" => { let e = self.hr.entry(day).or_default(); e.0 += v; e.1 += 1; }
            _ => self.records -= 1,
        }
    }

    fn workout(&mut self, a: &HashMap<String, String>, stats: &[HashMap<String, String>]) {
        let get = |k: &str| a.get(k).map(String::as_str).unwrap_or("");
        let start = get("startDate");
        let Some(date) = date_of(start) else { return };
        let mut mins = get("duration").parse::<f64>().map(|v| minutes(v, get("durationUnit"))).unwrap_or(0.0);
        if mins <= 0.0 {
            if let (Some(x), Some(y)) = (epoch(start), epoch(get("endDate"))) { mins = (y - x).max(0) as f64 / 60.0; }
        }
        // Older exports: attributes on the workout; newer ones: <WorkoutStatistics> inside it.
        let mut kc = get("totalEnergyBurned").parse::<f64>().ok().and_then(|v| kcal(v, get("totalEnergyBurnedUnit")));
        let mut dist = get("totalDistance").parse::<f64>().ok().and_then(|v| km(v, get("totalDistanceUnit"))).filter(|d| *d > 0.0);
        for s in stats {
            let sg = |k: &str| s.get(k).map(String::as_str).unwrap_or("");
            let Ok(sum) = sg("sum").parse::<f64>() else { continue };
            match sg("type").trim_start_matches("HKQuantityTypeIdentifier") {
                "ActiveEnergyBurned" if kc.is_none() => kc = kcal(sum, sg("unit")),
                t if t.starts_with("Distance") && dist.is_none() => dist = km(sum, sg("unit")).filter(|d| *d > 0.0),
                _ => {}
            }
        }
        self.workouts.push(Workout {
            start: start.to_string(), date,
            kind: get("workoutActivityType").trim_start_matches("HKWorkoutActivityType").to_string(),
            minutes: (mins * 10.0).round() / 10.0, kcal: kc.map(f64::round), km: dist.map(|d| (d * 100.0).round() / 100.0),
            source: get("sourceName").to_string(),
        });
    }

    fn finish(self) -> Import {
        let mut days: BTreeMap<String, Day> = BTreeMap::new();
        let r1 = |v: f64| (v * 10.0).round() / 10.0;
        for ((day, m), by_source) in self.sums {
            let best = by_source.values().cloned().fold(0.0, f64::max);
            let d = days.entry(day).or_default();
            match m {
                Sum::Steps => d.steps = Some(best.round()),
                Sum::Active => d.active_kcal = Some(best.round()),
                Sum::Distance => d.distance_km = Some((best * 100.0).round() / 100.0),
                Sum::KcalIn => d.kcal_in = Some(best.round()),
                Sum::Protein => d.protein = Some(r1(best)),
                Sum::Carbs => d.carbs = Some(r1(best)),
                Sum::Fat => d.fat = Some(r1(best)),
                Sum::Water => d.water_ml = Some(best.round()),
                Sum::Sleep => d.sleep_h = Some((best * 100.0).round() / 100.0),
            }
        }
        for (day, (_, v)) in self.weight { days.entry(day).or_default().weight_kg = Some((v * 100.0).round() / 100.0); }
        for (day, (_, v)) in self.fat { days.entry(day).or_default().body_fat = Some(r1(v)); }
        for (day, (s, n)) in self.hr { if n > 0 { days.entry(day).or_default().resting_hr = Some((s / n as f64).round()); } }
        let mut workouts = self.workouts;
        workouts.sort_by(|a, b| epoch(&a.start).cmp(&epoch(&b.start)));
        Import { days, workouts, records: self.records, sources: self.sources.into_keys().collect() }
    }
}

fn attrs(e: &BytesStart) -> HashMap<String, String> {
    e.attributes().flatten().map(|a| {
        let k = String::from_utf8_lossy(a.key.as_ref()).into_owned();
        let v = a.unescape_value().map(|v| v.into_owned()).unwrap_or_else(|_| String::from_utf8_lossy(&a.value).into_owned());
        (k, v)
    }).collect()
}

/// Reads export.xml from any reader.
pub fn read_xml<R: BufRead>(src: R) -> Result<Import, String> {
    let mut reader = quick_xml::Reader::from_reader(src);
    reader.config_mut().trim_text(true);
    let mut buf = Vec::new();
    let mut c = Collect::default();
    let mut root_seen = false;
    // The workout being read (its attributes and statistics).
    let mut open: Option<(HashMap<String, String>, Vec<HashMap<String, String>>)> = None;
    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => match e.name().as_ref() {
                b"HealthData" => root_seen = true,
                b"Record" => c.record(&attrs(&e)),
                b"Workout" => open = Some((attrs(&e), Vec::new())),
                _ => {}
            },
            Ok(Event::Empty(e)) => match e.name().as_ref() {
                b"Record" => c.record(&attrs(&e)),
                b"Workout" => c.workout(&attrs(&e), &[]),
                b"WorkoutStatistics" => if let Some((_, s)) = open.as_mut() { s.push(attrs(&e)) },
                _ => {}
            },
            Ok(Event::End(e)) if e.name().as_ref() == b"Workout" => {
                if let Some((a, s)) = open.take() { c.workout(&a, &s); }
            }
            Ok(Event::Eof) => break,
            Err(e) => {
                // A cut-off file still gives what was read so far.
                if c.records > 0 { break; }
                return Err(format!("not a Health export: {e}"));
            }
            _ => {}
        }
        buf.clear();
    }
    if !root_seen { return Err("not a Health export (no <HealthData>)".into()); }
    Ok(c.finish())
}

/// export.zip (as the iPhone makes it) or export.xml.
pub fn import(path: &Path) -> Result<Import, String> {
    let f = std::fs::File::open(path).map_err(|e| format!("{}: {e}", path.display()))?;
    let mut head = [0u8; 4];
    let n = (&f).read(&mut head).map_err(|e| e.to_string())?;
    drop(f);
    let f = std::fs::File::open(path).map_err(|e| e.to_string())?;
    if n == 4 && &head == b"PK\x03\x04" {
        let mut z = zip::ZipArchive::new(f).map_err(|e| format!("zip: {e}"))?;
        // The main file: the largest .xml that is not the clinical-records one (export_cda.xml). Its name is
        // translated on some iPhones (export.xml / Export.xml / exportieren.xml).
        let mut best: Option<(usize, u64)> = None;
        for i in 0..z.len() {
            let e = z.by_index(i).map_err(|e| e.to_string())?;
            let name = e.name().to_lowercase();
            if name.ends_with(".xml") && !name.contains("cda") && !name.contains("__macosx") && best.map_or(true, |(_, s)| e.size() > s) {
                best = Some((i, e.size()));
            }
        }
        let (i, _) = best.ok_or("no export.xml in the zip file")?;
        let e = z.by_index(i).map_err(|e| e.to_string())?;
        return read_xml(BufReader::with_capacity(1 << 20, e));
    }
    read_xml(BufReader::with_capacity(1 << 20, f))
}

/* ---------------- The bridge file from a Shortcut ---------------- */

#[derive(Deserialize)]
struct BridgeIn {
    #[serde(default)]
    days: Vec<BridgeDay>,
}
#[derive(Deserialize)]
struct BridgeDay {
    date: String,
    #[serde(flatten)]
    day: Day,
}

/// `health-in.json` as an Apple Shortcut writes it: {"days": [{"date": "2026-11-29", "steps": 8000, "activeKcal": 420,
/// "weightKg": 72.4, "sleepH": 7.2, …}]}. Numbers may also come as text (Shortcuts writes them that way sometimes).
pub fn read_bridge(text: &str) -> Result<BTreeMap<String, Day>, String> {
    // Shortcuts likes to write numbers as "8 000" or "72,4" text: make them numbers first.
    let mut v: serde_json::Value = serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| format!("health-in.json: {e}"))?;
    if let Some(days) = v.get_mut("days").and_then(|d| d.as_array_mut()) {
        for d in days.iter_mut().filter_map(|d| d.as_object_mut()) {
            for (k, x) in d.iter_mut() {
                if k == "date" { continue; }
                if let Some(s) = x.as_str() {
                    let clean: String = s.chars().filter(|c| !c.is_whitespace() && *c != '\u{a0}' && *c != '\u{202f}').collect::<String>().replace(',', ".");
                    *x = clean.parse::<f64>().map(serde_json::Value::from).unwrap_or(serde_json::Value::Null);
                }
            }
        }
    }
    let b: BridgeIn = serde_json::from_value(v).map_err(|e| format!("health-in.json: {e}"))?;
    let mut out = BTreeMap::new();
    for d in b.days {
        let date = d.date.get(0..10).unwrap_or("").to_string();
        if date_of(&date).is_some() { out.insert(date, d.day); }
    }
    Ok(out)
}

/* ---------------- HealthKit (iPhone) ---------------- */

#[derive(Deserialize)]
struct KitRead {
    #[serde(default)]
    days: BTreeMap<String, Day>,
    #[serde(default)]
    workouts: Vec<Workout>,
}

/// What the HealthKit plugin read (`{"days": {date: Day}, "workouts": [Workout]}`), checked and in the shape of an
/// export import: days with a proper date, workouts sorted, no empty days.
pub fn from_healthkit(v: serde_json::Value) -> Result<Import, String> {
    let k: KitRead = serde_json::from_value(v).map_err(|e| format!("Apple Health: {e}"))?;
    let days: BTreeMap<String, Day> = k.days.into_iter().filter(|(d, day)| date_of(d).is_some() && *day != Day::default()).collect();
    let mut workouts: Vec<Workout> = k.workouts.into_iter().filter(|w| date_of(&w.date).is_some() && w.minutes >= 0.0).collect();
    workouts.sort_by(|a, b| a.start.cmp(&b.start));
    let mut sources: Vec<String> = workouts.iter().map(|w| w.source.clone()).filter(|s| !s.is_empty()).collect();
    sources.sort();
    sources.dedup();
    Ok(Import { records: days.len() + workouts.len(), days, workouts, sources })
}

#[cfg(test)]
mod tests {
    use super::*;

    const XML: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE HealthData [
<!ELEMENT HealthData (ExportDate,Me,(Record|Workout)*)>
]>
<HealthData locale="de_DE">
 <ExportDate value="2026-11-29 10:00:00 +0100"/>
 <Me HKCharacteristicTypeIdentifierBiologicalSex="HKBiologicalSexMale"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-11-28 08:00:00 +0100" endDate="2026-11-28 08:10:00 +0100" value="1000"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2026-11-28 12:00:00 +0100" endDate="2026-11-28 12:10:00 +0100" value="2500"/>
 <Record type="HKQuantityTypeIdentifierStepCount" sourceName="Apple Watch von Jamie" unit="count" startDate="2026-11-28 08:00:00 +0100" endDate="2026-11-28 08:10:00 +0100" value="3200"/>
 <Record type="HKQuantityTypeIdentifierActiveEnergyBurned" sourceName="Apple Watch" unit="kJ" startDate="2026-11-28 08:00:00 +0100" endDate="2026-11-28 09:00:00 +0100" value="418.4"/>
 <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Waage" unit="kg" startDate="2026-11-28 07:00:00 +0100" endDate="2026-11-28 07:00:00 +0100" value="80.4"/>
 <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Waage" unit="kg" startDate="2026-11-28 21:00:00 +0100" endDate="2026-11-28 21:00:00 +0100" value="81"/>
 <Record type="HKQuantityTypeIdentifierBodyMass" sourceName="Health" unit="lb" startDate="2026-11-27 07:00:00 +0100" endDate="2026-11-27 07:00:00 +0100" value="176.37"/>
 <Record type="HKQuantityTypeIdentifierBodyFatPercentage" sourceName="Waage" unit="%" startDate="2026-11-28 07:00:00 +0100" endDate="2026-11-28 07:00:00 +0100" value="0.183"/>
 <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-11-28 07:00:00 +0100" endDate="2026-11-28 07:00:00 +0100" value="58"/>
 <Record type="HKQuantityTypeIdentifierRestingHeartRate" sourceName="Watch" unit="count/min" startDate="2026-11-28 17:00:00 +0100" endDate="2026-11-28 17:00:00 +0100" value="62"/>
 <Record type="HKQuantityTypeIdentifierDietaryEnergyConsumed" sourceName="Yazio" unit="kcal" startDate="2026-11-28 13:00:00 +0100" endDate="2026-11-28 13:00:00 +0100" value="650"/>
 <Record type="HKQuantityTypeIdentifierDietaryWater" sourceName="Yazio" unit="L" startDate="2026-11-28 13:00:00 +0100" endDate="2026-11-28 13:00:00 +0100" value="0.5"/>
 <Record type="HKQuantityTypeIdentifierHeartRate" sourceName="Watch" unit="count/min" startDate="2026-11-28 13:00:00 +0100" endDate="2026-11-28 13:00:00 +0100" value="90">
  <MetadataEntry key="HKMetadataKeyHeartRateMotionContext" value="0"/>
 </Record>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-11-27 23:30:00 +0100" endDate="2026-11-28 03:30:00 +0100" value="HKCategoryValueSleepAnalysisAsleepCore"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-11-28 03:30:00 +0100" endDate="2026-11-28 04:00:00 +0100" value="HKCategoryValueSleepAnalysisAwake"/>
 <Record type="HKCategoryTypeIdentifierSleepAnalysis" sourceName="Watch" startDate="2026-11-28 04:00:00 +0100" endDate="2026-11-28 07:00:00 +0100" value="HKCategoryValueSleepAnalysisAsleepREM"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30.5" durationUnit="min" totalDistance="5.2" totalDistanceUnit="km" totalEnergyBurned="320" totalEnergyBurnedUnit="kcal" sourceName="Watch" startDate="2026-11-27 18:00:00 +0100" endDate="2026-11-27 18:30:30 +0100"/>
 <Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="3000" durationUnit="s" sourceName="Watch" startDate="2026-11-28 17:00:00 +0100" endDate="2026-11-28 17:50:00 +0100">
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="2026-11-28 17:00:00 +0100" endDate="2026-11-28 17:50:00 +0100" sum="250.4" unit="kcal"/>
  <WorkoutEvent type="HKWorkoutEventTypePause" date="2026-11-28 17:20:00 +0100"/>
 </Workout>
</HealthData>
"#;

    #[test]
    fn reads_days_and_workouts() {
        let r = read_xml(XML.as_bytes()).unwrap();
        let d = &r.days["2026-11-28"];
        assert_eq!(d.steps, Some(3500.0), "per day the source with the most steps, never both");
        assert_eq!(d.active_kcal, Some(100.0), "kJ become kcal");
        assert_eq!(d.weight_kg, Some(81.0), "the last weight of the day");
        assert_eq!(d.body_fat, Some(18.3));
        assert_eq!(d.resting_hr, Some(60.0));
        assert_eq!(d.kcal_in, Some(650.0));
        assert_eq!(d.water_ml, Some(500.0));
        assert_eq!(d.sleep_h, Some(7.0), "awake time is not sleep");
        assert_eq!(r.days["2026-11-27"].weight_kg, Some(80.0), "pounds become kg");
        assert_eq!(r.workouts.len(), 2);
        assert_eq!(r.workouts[0].kind, "Running");
        assert_eq!(r.workouts[0].km, Some(5.2));
        assert_eq!(r.workouts[0].kcal, Some(320.0));
        assert_eq!(r.workouts[1].kind, "TraditionalStrengthTraining");
        assert_eq!(r.workouts[1].minutes, 50.0);
        assert_eq!(r.workouts[1].kcal, Some(250.0), "energy from WorkoutStatistics");
        assert!(r.sources.contains(&"Yazio".to_string()));
        assert_eq!(r.records, 15, "heart rate samples are not counted");
    }

    #[test]
    fn rejects_other_files() {
        assert!(read_xml("<html><body>hi</body></html>".as_bytes()).is_err());
        assert!(read_xml("no xml at all".as_bytes()).is_err());
    }

    #[test]
    fn reads_the_zip() {
        use std::io::Write;
        let dir = std::env::temp_dir().join(format!("life-health-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let p = dir.join("export.zip");
        let mut z = zip::ZipWriter::new(std::fs::File::create(&p).unwrap());
        let o = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
        z.start_file("apple_health_export/export_cda.xml", o).unwrap();
        z.write_all(b"<ClinicalDocument/>").unwrap();
        z.start_file("apple_health_export/Export.xml", o).unwrap();
        z.write_all(XML.as_bytes()).unwrap();
        z.finish().unwrap();
        let r = import(&p).unwrap();
        assert_eq!(r.days["2026-11-28"].steps, Some(3500.0));
        let x = dir.join("export.xml");
        std::fs::write(&x, XML).unwrap();
        assert_eq!(import(&x).unwrap().workouts.len(), 2);
        let _ = std::fs::remove_dir_all(dir);
    }

    #[test]
    fn epoch_and_bridge() {
        assert_eq!(epoch("1970-01-01 00:00:00 +0000"), Some(0));
        assert_eq!(epoch("1970-01-01 01:00:00 +0100"), Some(0));
        assert_eq!(epoch("2000-03-01 00:00:00 +0000"), Some(951_868_800));
        assert_eq!(epoch("bad"), None);
        let b = read_bridge(r#"{"days": [{"date": "2026-11-29", "steps": "8 412", "activeKcal": 420, "weightKg": "72,4"}, {"date": "nope", "steps": 1}]}"#).unwrap();
        assert_eq!(b.len(), 1);
        assert_eq!(b["2026-11-29"].steps, Some(8412.0));
        assert_eq!(b["2026-11-29"].weight_kg, Some(72.4));
        assert_eq!(b["2026-11-29"].active_kcal, Some(420.0));
        assert!(read_bridge("{").is_err());
    }

    #[test]
    fn healthkit_answer() {
        let v = serde_json::json!({
            "days": {"2026-11-29": {"steps": 8412.0, "sleepH": 7.2, "waterMl": 1500.0}, "2026-11-30": {}, "bad": {"steps": 1.0}},
            "workouts": [
                {"start": "2026-11-29 18:00:00 +0100", "date": "2026-11-29", "kind": "Running", "minutes": 30.5, "km": 5.1, "source": "Apple Watch"},
                {"start": "2026-11-28 07:00:00 +0100", "date": "2026-11-28", "kind": "TraditionalStrengthTraining", "minutes": 55.0, "kcal": null, "source": "Life Studio"}
            ]
        });
        let r = from_healthkit(v).unwrap();
        assert_eq!(r.days.len(), 1);
        assert_eq!(r.days["2026-11-29"].steps, Some(8412.0));
        assert_eq!(r.days["2026-11-29"].water_ml, Some(1500.0));
        assert_eq!(r.workouts[0].kind, "TraditionalStrengthTraining");
        assert_eq!(r.workouts[1].km, Some(5.1));
        assert_eq!(r.sources, vec!["Apple Watch".to_string(), "Life Studio".to_string()]);
        assert!(from_healthkit(serde_json::json!({"days": []})).is_err());
    }
}
