// Hide the console window in release builds on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! Life Studio: nutrition, training and body in one app. A food diary with calories and macros (built-in foods, Open
//! Food Facts, own foods), water and fasting; gym workouts with routines, sets, rest timer, records and a muscle map;
//! weight and body measurements; Apple Health: its export is read (health.rs) and a bridge file for Apple Shortcuts
//! carries things both ways. The window (ui/app.js) does the work; Rust keeps the file (store.rs), reads Health and asks
//! Open Food Facts (food.rs).

mod appicon;
mod food;
mod health;
mod mcp;
mod mcp_tools;
mod shared;
mod store;

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_opener::OpenerExt;

/// The first save of a session keeps a .bak of the old file.
static SAVED_ONCE: AtomicBool = AtomicBool::new(false);

/// The app's texts in English and German (i18n/*.json, built into the program).
#[tauri::command]
fn texts() -> serde_json::Value {
    let parse = |s: &str| serde_json::from_str::<serde_json::Value>(s).unwrap_or_default();
    serde_json::json!({"en": parse(include_str!("../i18n/en.json")), "de": parse(include_str!("../i18n/de.json"))})
}

/* ---------- The data file ---------- */

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    store::folder(shared::sync_dir(app), app.path().app_data_dir().ok()).ok_or_else(|| "no data folder".into())
}

#[tauri::command]
fn data_load(app: AppHandle) -> Result<serde_json::Value, String> { store::load(&data_dir(&app)?) }

#[tauri::command]
fn data_save(app: AppHandle, data: serde_json::Value) -> Result<u64, String> {
    let first = !SAVED_ONCE.swap(true, Ordering::Relaxed);
    store::save(&data_dir(&app)?, &data, first)
}

/// The file's stamp now (to notice a save from the other computer).
#[tauri::command]
fn data_stamp(app: AppHandle) -> u64 { data_dir(&app).map(|d| store::stamp(&d.join(store::FILE))).unwrap_or(0) }

#[tauri::command]
fn inbox_take(app: AppHandle) -> Vec<serde_json::Value> { data_dir(&app).map(|d| store::inbox_take(&d)).unwrap_or_default() }

#[tauri::command]
fn data_folder_open(app: AppHandle) -> Result<(), String> {
    let d = data_dir(&app)?;
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    app.opener().open_path(d.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())
}

/* ---------- Food ---------- */

#[tauri::command]
async fn food_search(query: String, lang: String) -> Result<Vec<food::Food>, String> {
    let lang = if lang == "en" { "en" } else { "de" };
    tauri::async_runtime::spawn_blocking(move || food::search(&query, lang)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn food_product(code: String, lang: String) -> Result<Option<food::Food>, String> {
    let lang = if lang == "en" { "en" } else { "de" };
    tauri::async_runtime::spawn_blocking(move || food::product(&code, lang)).await.map_err(|e| e.to_string())?
}

/* ---------- Apple Health ---------- */

/// Asks for export.zip / export.xml; None when cancelled.
#[tauri::command]
async fn health_pick(app: AppHandle, label: String) -> Result<Option<String>, String> {
    let Some(f) = shared::file_dialog(&app).add_filter(&label, &["zip", "xml"]).blocking_pick_file() else { return Ok(None) };
    Ok(Some(f.into_path().map_err(|e| e.to_string())?.to_string_lossy().into_owned()))
}

#[tauri::command]
async fn health_import(path: String) -> Result<health::Import, String> {
    tauri::async_runtime::spawn_blocking(move || health::import(std::path::Path::new(&path))).await.map_err(|e| e.to_string())?
}

/// The Shortcuts bridge folder: the one chosen, else `<data folder>/Apple Health`.
fn bridge_dir(app: &AppHandle, dir: &str) -> Result<PathBuf, String> {
    if !dir.is_empty() { return Ok(PathBuf::from(dir)); }
    Ok(data_dir(app)?.join("Apple Health"))
}

#[tauri::command]
fn bridge_info(app: AppHandle, dir: String) -> Result<serde_json::Value, String> {
    let d = bridge_dir(&app, &dir)?;
    let inp = d.join("health-in.json");
    Ok(serde_json::json!({"dir": d.to_string_lossy(), "in": inp.exists(), "inStamp": store::stamp(&inp), "out": d.join("health-out.json").exists()}))
}

#[tauri::command]
fn bridge_pick(app: AppHandle) -> Option<String> {
    shared::file_dialog(&app).blocking_pick_folder().and_then(|f| f.into_path().ok()).map(|p| p.to_string_lossy().into_owned())
}

/// Writes health-out.json (what a Shortcut puts into Apple Health).
#[tauri::command]
fn bridge_write(app: AppHandle, dir: String, content: String) -> Result<String, String> {
    let d = bridge_dir(&app, &dir)?;
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    let p = d.join("health-out.json");
    let tmp = d.join("health-out.json.tmp");
    std::fs::write(&tmp, content).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &p).map_err(|e| e.to_string())?;
    Ok(p.to_string_lossy().into_owned())
}

/// Reads health-in.json (what a Shortcut took out of Apple Health).
#[tauri::command]
fn bridge_read(app: AppHandle, dir: String) -> Result<Option<std::collections::BTreeMap<String, health::Day>>, String> {
    let p = bridge_dir(&app, &dir)?.join("health-in.json");
    match std::fs::read_to_string(&p) {
        Ok(s) => health::read_bridge(&s).map(Some),
        Err(_) => Ok(None),
    }
}

#[tauri::command]
fn bridge_open(app: AppHandle, dir: String) -> Result<(), String> {
    let d = bridge_dir(&app, &dir)?;
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    app.opener().open_path(d.to_string_lossy(), None::<&str>).map_err(|e| e.to_string())
}

/* ---------- Files, links, menus ---------- */

/// Saves text (CSV / JSON export) where the user chooses.
#[tauri::command]
async fn export_file(app: AppHandle, name: String, label: String, ext: String, content: String) -> Result<Option<String>, String> {
    let Some(f) = shared::file_dialog(&app).set_file_name(&name).add_filter(&label, &[ext.as_str()]).blocking_save_file() else { return Ok(None) };
    let p = f.into_path().map_err(|e| e.to_string())?;
    // CSV with a BOM so Excel reads the umlauts right.
    let body = if ext == "csv" { format!("\u{feff}{content}") } else { content };
    std::fs::write(&p, body).map_err(|e| e.to_string())?;
    Ok(Some(p.to_string_lossy().into_owned()))
}

/// Reads a JSON backup the user picks.
#[tauri::command]
async fn import_file(app: AppHandle, label: String) -> Result<Option<String>, String> {
    let Some(f) = shared::file_dialog(&app).add_filter(&label, &["json"]).blocking_pick_file() else { return Ok(None) };
    let p = f.into_path().map_err(|e| e.to_string())?;
    std::fs::read_to_string(&p).map(Some).map_err(|e| e.to_string())
}

#[tauri::command]
fn open_url(app: AppHandle, url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) { return Err("not a web address".into()); }
    app.opener().open_url(url, None::<&str>).map_err(|e| e.to_string())
}

#[derive(serde::Deserialize)]
struct MenuEntry {
    id: Option<String>,
    label: Option<String>,
    enabled: Option<bool>,
    checked: Option<bool>,
    accel: Option<String>,
}

/// Shows a native (OS) context menu at the mouse position; the chosen id reaches the UI as a "context-menu" event.
#[tauri::command]
fn context_menu(app: AppHandle, window: tauri::Window, items: Vec<MenuEntry>) -> Result<(), String> {
    use tauri::menu::{CheckMenuItemBuilder, MenuBuilder, MenuItemBuilder};
    let mut menu = MenuBuilder::new(&app);
    for entry in items {
        let Some(id) = entry.id else { menu = menu.separator(); continue };
        let label = entry.label.unwrap_or_default();
        let enabled = entry.enabled.unwrap_or(true);
        if let Some(checked) = entry.checked {
            let item = CheckMenuItemBuilder::with_id(id, label).enabled(enabled).checked(checked).build(&app).map_err(|e| e.to_string())?;
            menu = menu.item(&item);
            continue;
        }
        let plain = || MenuItemBuilder::with_id(id.clone(), label.clone()).enabled(enabled);
        let item = match entry.accel.as_deref() {
            Some(a) => plain().accelerator(a).build(&app).or_else(|_| plain().build(&app)),
            None => plain().build(&app),
        }
        .map_err(|e| e.to_string())?;
        menu = menu.item(&item);
    }
    let menu = menu.build().map_err(|e| e.to_string())?;
    window.popup_menu(&menu).map_err(|e| e.to_string())
}

#[tauri::command]
fn clipboard_read(app: AppHandle) -> String { app.clipboard().read_text().unwrap_or_default() }

#[tauri::command]
fn clipboard_write(app: AppHandle, text: String) -> Result<(), String> { app.clipboard().write_text(text).map_err(|e| e.to_string()) }

fn main() {
    if mcp::wanted() { return mcp_tools::run(); }
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .on_menu_event(|app, event| { let _ = app.emit("context-menu", event.id().as_ref()); })
        .invoke_handler(tauri::generate_handler![
            appicon::set_dock_icon,
            shared::shared_get,
            shared::shared_set,
            texts,
            data_load,
            data_save,
            data_stamp,
            inbox_take,
            data_folder_open,
            food_search,
            food_product,
            health_pick,
            health_import,
            bridge_info,
            bridge_pick,
            bridge_write,
            bridge_read,
            bridge_open,
            export_file,
            import_file,
            open_url,
            context_menu,
            clipboard_read,
            clipboard_write
        ])
        .run(tauri::generate_context!())
        .expect("error while running Life Studio");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn texts_parse_and_match() {
        let t = texts();
        let (en, de) = (t["en"].as_object().unwrap(), t["de"].as_object().unwrap());
        assert!(en.len() > 100);
        assert!(en.keys().all(|k| de.contains_key(k)), "every English text has a German one: {:?}", en.keys().find(|k| !de.contains_key(*k)));
        assert!(de.keys().all(|k| en.contains_key(k)), "every German text has an English one: {:?}", de.keys().find(|k| !en.contains_key(*k)));
    }
}
