//! What Life Studio offers over MCP (mcp.rs): reading the diary, workouts and weight, searching foods, and logging food,
//! water and weight. Logged entries go into the inbox (store.rs) — the window takes them over, nothing is overwritten.

use crate::{food, mcp, store};
use serde_json::{json, Value};
use std::path::PathBuf;

pub fn run() { mcp::serve("life-studio", env!("CARGO_PKG_VERSION"), &tools(), &call) }

/// Where Tauri keeps app data (app_data_dir) — without a window there is no AppHandle.
fn local_dir() -> Option<PathBuf> {
    const ID: &str = "com.studiofamily.lifestudio";
    let home = std::env::var_os("HOME").map(PathBuf::from);
    if cfg!(windows) { return std::env::var_os("APPDATA").map(|d| PathBuf::from(d).join(ID)); }
    if cfg!(target_os = "macos") { return home.map(|h| h.join("Library").join("Application Support").join(ID)); }
    std::env::var_os("XDG_DATA_HOME").map(PathBuf::from).or_else(|| home.map(|h| h.join(".local").join("share"))).map(|d| d.join(ID))
}

fn data_dir() -> Result<PathBuf, String> {
    let sync = mcp::studio_dir().map(|d| crate::shared::read_from(&d.join("shared.json")))
        .and_then(|m| m.get("syncFolder").and_then(Value::as_str).map(PathBuf::from)).filter(|d| d.is_dir());
    store::folder(sync, local_dir()).ok_or_else(|| "no data folder".to_string())
}

fn data() -> Result<Value, String> {
    let v = store::load(&data_dir()?)?;
    if v["data"].is_null() { return Err("Life Studio has no data yet — open the app once.".into()); }
    Ok(v["data"].clone())
}

fn tools() -> Vec<Value> {
    let date = json!({"type": "string", "description": "Day as YYYY-MM-DD (default: today)"});
    vec![
        mcp::tool("day", "One day of the food diary: what was eaten per meal with calories, protein, carbohydrates and fat, totals against the goal, water, workouts and weight.",
            json!({"date": date}), &[]),
        mcp::tool("workouts", "The latest gym workouts: exercises with their sets (weight × reps), duration and volume.",
            json!({"count": {"type": "integer", "description": "How many (default 5)"}}), &[]),
        mcp::tool("weight", "The weight log (kg, newest last) and body measurements.", json!({"days": {"type": "integer", "description": "How many days back (default 90)"}}), &[]),
        mcp::tool("search_food", "Search foods in Open Food Facts (name or barcode): calories, protein, carbohydrates and fat per 100 g. Needs the internet.",
            json!({"query": {"type": "string"}, "lang": {"type": "string", "description": "de or en (default de)"}}), &["query"]),
        mcp::tool("log_food", "Add a food to the diary (Life Studio takes it over when its window is open or opened next). Give the values for the amount eaten.",
            json!({"name": {"type": "string"}, "grams": {"type": "number"}, "kcal": {"type": "number"}, "protein": {"type": "number"}, "carbs": {"type": "number"}, "fat": {"type": "number"},
                   "meal": {"type": "string", "enum": ["breakfast", "lunch", "dinner", "snack"]}, "date": date}), &["name", "kcal"]),
        mcp::tool("log_weight", "Add a weight (kg) to the weight log.", json!({"kg": {"type": "number"}, "date": date}), &["kg"]),
        mcp::tool("log_water", "Add water drunk (ml).", json!({"ml": {"type": "number"}, "date": date}), &["ml"]),
    ]
}

fn today() -> String {
    // Local date from the system clock (the server has no window to ask; UTC offset of the OS is not known in std).
    let out = std::process::Command::new(if cfg!(windows) { "powershell" } else { "date" })
        .args(if cfg!(windows) { vec!["-NoProfile", "-Command", "Get-Date -Format yyyy-MM-dd"] } else { vec!["+%Y-%m-%d"] })
        .output().ok().map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string()).unwrap_or_default();
    if out.len() == 10 { out } else { "1970-01-01".into() }
}

fn date_arg(args: &Value) -> Result<String, String> {
    let d = mcp::opt_text(args, "date");
    if d.is_empty() { return Ok(today()); }
    let ok = d.len() == 10 && d.as_bytes()[4] == b'-' && d.as_bytes()[7] == b'-' && d.chars().filter(char::is_ascii_digit).count() == 8;
    if ok { Ok(d) } else { Err(format!("date must look like 2026-11-29, not „{d}“")) }
}

fn n(v: &Value) -> f64 { v.as_f64().unwrap_or(0.0) }

/// The day as readable text.
pub fn day_text(d: &Value, date: &str) -> String {
    let day = &d["diary"][date];
    let mut out = format!("{date}\n");
    let (mut k, mut p, mut c, mut f) = (0.0, 0.0, 0.0, 0.0);
    for meal in ["breakfast", "lunch", "dinner", "snack"] {
        let list = day["meals"][meal].as_array().cloned().unwrap_or_default();
        if list.is_empty() { continue; }
        out.push_str(&format!("\n{meal}:\n"));
        for e in list {
            k += n(&e["kcal"]); p += n(&e["p"]); c += n(&e["c"]); f += n(&e["f"]);
            out.push_str(&format!("  - {}{} — {:.0} kcal, P {:.0} g, C {:.0} g, F {:.0} g\n", e["name"].as_str().unwrap_or("?"),
                e["g"].as_f64().map(|g| format!(" ({g:.0} g)")).unwrap_or_default(), n(&e["kcal"]), n(&e["p"]), n(&e["c"]), n(&e["f"])));
        }
    }
    let goal = &d["goals"];
    out.push_str(&format!("\nTotal: {k:.0} kcal (goal {:.0}), protein {p:.0} g (goal {:.0}), carbs {c:.0} g (goal {:.0}), fat {f:.0} g (goal {:.0})\n",
        n(&goal["kcal"]), n(&goal["p"]), n(&goal["c"]), n(&goal["f"])));
    out.push_str(&format!("Water: {:.0} ml (goal {:.0})\n", n(&day["water"]), n(&goal["water"])));
    for w in d["workouts"].as_array().into_iter().flatten().filter(|w| w["date"] == date) {
        out.push_str(&format!("Workout: {} ({} exercises)\n", w["name"].as_str().unwrap_or(""), w["exercises"].as_array().map_or(0, Vec::len)));
    }
    if let Some(h) = d["health"]["days"][date].as_object() {
        if let Some(s) = h.get("steps").and_then(Value::as_f64) { out.push_str(&format!("Steps (Apple Health): {s:.0}\n")); }
        if let Some(a) = h.get("activeKcal").and_then(Value::as_f64) { out.push_str(&format!("Active energy (Apple Health): {a:.0} kcal\n")); }
    }
    if let Some(w) = d["weights"].as_array().and_then(|a| a.iter().rev().find(|w| w["date"].as_str().is_some_and(|x| x <= date))) {
        out.push_str(&format!("Weight: {} kg ({})\n", n(&w["kg"]), w["date"].as_str().unwrap_or("")));
    }
    out
}

fn call(name: &str, args: &Value) -> Result<Value, String> {
    let num_arg = |k: &str| args.get(k).and_then(Value::as_f64).filter(|v| v.is_finite() && *v >= 0.0);
    match name {
        "day" => Ok(Value::String(day_text(&data()?, &date_arg(args)?))),
        "workouts" => {
            let d = data()?;
            let count = args.get("count").and_then(Value::as_u64).unwrap_or(5).clamp(1, 50) as usize;
            let all = d["workouts"].as_array().cloned().unwrap_or_default();
            let list: Vec<Value> = all.iter().rev().take(count).map(|w| {
                let ex: Vec<Value> = w["exercises"].as_array().into_iter().flatten().map(|e| json!({
                    "exercise": e["nm"], "sets": e["sets"].as_array().into_iter().flatten().filter(|s| s["done"] == true).map(|s| format!("{} kg × {}", n(&s["w"]), n(&s["r"]))).collect::<Vec<_>>()
                })).collect();
                json!({"date": w["date"], "name": w["name"], "minutes": ((n(&w["end"]) - n(&w["start"])) / 60000.0).round(), "exercises": ex})
            }).collect();
            Ok(json!(list))
        }
        "weight" => {
            let d = data()?;
            let days = args.get("days").and_then(Value::as_u64).unwrap_or(90) as usize;
            let w = d["weights"].as_array().cloned().unwrap_or_default();
            Ok(json!({"weights": w.iter().rev().take(days).rev().collect::<Vec<_>>(), "measures": d["measures"]}))
        }
        "search_food" => {
            let lang = if mcp::opt_text(args, "lang") == "en" { "en" } else { "de" };
            let r = food::search(&mcp::text(args, "query")?, lang).map_err(|e| match e.as_str() {
                "offline" => "No internet connection (Open Food Facts could not be reached).".to_string(),
                _ => e,
            })?;
            Ok(json!(r))
        }
        "log_food" => {
            let meal = mcp::opt_text(args, "meal");
            let meal = if ["breakfast", "lunch", "dinner", "snack"].contains(&meal.as_str()) { meal } else { "snack".into() };
            let e = json!({"kind": "food", "date": date_arg(args)?, "meal": meal, "name": mcp::text(args, "name")?, "g": num_arg("grams"),
                "kcal": num_arg("kcal").ok_or("kcal is needed")?, "p": num_arg("protein").unwrap_or(0.0), "c": num_arg("carbs").unwrap_or(0.0), "f": num_arg("fat").unwrap_or(0.0)});
            store::inbox_add(&data_dir()?, e)?;
            Ok(Value::String("Added — Life Studio puts it into the diary.".into()))
        }
        "log_weight" => {
            let kg = num_arg("kg").filter(|k| (20.0..400.0).contains(k)).ok_or("kg: between 20 and 400")?;
            store::inbox_add(&data_dir()?, json!({"kind": "weight", "date": date_arg(args)?, "kg": kg}))?;
            Ok(Value::String("Added to the weight log.".into()))
        }
        "log_water" => {
            let ml = num_arg("ml").filter(|m| *m > 0.0 && *m <= 5000.0).ok_or("ml: between 1 and 5000")?;
            store::inbox_add(&data_dir()?, json!({"kind": "water", "date": date_arg(args)?, "ml": ml}))?;
            Ok(Value::String("Added.".into()))
        }
        _ => Err(format!("unknown tool: {name}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn day_and_arguments() {
        let d = json!({"goals": {"kcal": 2000, "p": 120, "c": 250, "f": 60, "water": 2000},
            "diary": {"2026-11-29": {"water": 750, "meals": {"breakfast": [{"name": "Haferflocken", "g": 60, "kcal": 222, "p": 8, "c": 35, "f": 4}]}}},
            "workouts": [{"date": "2026-11-29", "name": "Push", "exercises": [{"nm": "Bankdrücken", "sets": []}]}],
            "weights": [{"date": "2026-11-20", "kg": 80.5}, {"date": "2026-12-01", "kg": 79}]});
        let t = day_text(&d, "2026-11-29");
        assert!(t.contains("Haferflocken (60 g) — 222 kcal"));
        assert!(t.contains("Total: 222 kcal (goal 2000)"));
        assert!(t.contains("Water: 750 ml"));
        assert!(t.contains("Workout: Push (1 exercises)"));
        assert!(t.contains("Weight: 80.5 kg"), "the last weight up to that day");
        assert!(date_arg(&json!({"date": "29.11.2026"})).is_err());
        assert_eq!(date_arg(&json!({"date": "2026-11-29"})).unwrap(), "2026-11-29");
        assert_eq!(today().len(), 10);
        assert_eq!(tools().len(), 7);
        assert!(call("log_weight", &json!({"kg": 5})).is_err());
        assert!(call("nope", &json!({})).is_err());
    }
}
