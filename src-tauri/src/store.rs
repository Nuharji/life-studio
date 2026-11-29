//! Where Life Studio keeps its data: one JSON file, `life.json`. With a sync folder set in Studio Hub (iCloud Drive,
//! OneDrive, Dropbox …) it lives in `<sync folder>/Life Studio/`, so two computers share it; otherwise in the app's own
//! data folder. The window loads and saves the whole file; saving never leaves it half written, and the first save of a
//! session keeps the previous version as `life.json.bak`.
//!
//! Next to it, `inbox.json`: entries other programs add (the MCP server — e.g. „log 200 g yogurt for breakfast“). The
//! window takes them into the diary when it loads or gets the focus, so nobody overwrites the other.

use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

pub const FILE: &str = "life.json";
pub const INBOX: &str = "inbox.json";

/// The data folder: in the sync folder when one is set, else `local`. Data that is only local is copied over the first
/// time a sync folder is used.
pub fn folder(sync: Option<PathBuf>, local: Option<PathBuf>) -> Option<PathBuf> {
    let Some(s) = sync.map(|s| s.join("Life Studio")) else { return local };
    if !s.join(FILE).exists() {
        if let Some(l) = local.as_ref().map(|l| l.join(FILE)).filter(|l| l.exists()) {
            if std::fs::create_dir_all(&s).is_ok() { let _ = std::fs::copy(l, s.join(FILE)); }
        }
    }
    Some(s)
}

/// When the file was last changed (ms), 0 when there is none: tells the window whether someone else saved meanwhile.
pub fn stamp(p: &Path) -> u64 {
    std::fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0)
}

pub fn load(dir: &Path) -> Result<Value, String> {
    let p = dir.join(FILE);
    let data = match std::fs::read_to_string(&p) {
        Ok(s) => serde_json::from_str::<Value>(&s).map_err(|e| format!("{}: {e}", p.display()))?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Value::Null,
        Err(e) => return Err(format!("{}: {e}", p.display())),
    };
    Ok(json!({"data": data, "stamp": stamp(&p), "path": p.to_string_lossy()}))
}

/// Saves the data; `backup` keeps the old file as .bak first. Returns the new stamp.
pub fn save(dir: &Path, data: &Value, backup: bool) -> Result<u64, String> {
    if !data.is_object() { return Err("expected an object".into()); }
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let p = dir.join(FILE);
    if backup && p.exists() { let _ = std::fs::copy(&p, dir.join("life.json.bak")); }
    let tmp = dir.join(format!("life.json.{}.tmp", std::process::id()));
    std::fs::write(&tmp, serde_json::to_vec_pretty(data).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &p).map_err(|e| e.to_string())?;
    Ok(stamp(&p))
}

/// Adds one entry to the inbox.
pub fn inbox_add(dir: &Path, entry: Value) -> Result<(), String> {
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let p = dir.join(INBOX);
    let mut list = std::fs::read_to_string(&p).ok().and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default();
    list.push(entry);
    let tmp = dir.join(format!("inbox.json.{}.tmp", std::process::id()));
    std::fs::write(&tmp, serde_json::to_vec_pretty(&list).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &p).map_err(|e| e.to_string())
}

/// Takes all inbox entries out (the file is emptied).
pub fn inbox_take(dir: &Path) -> Vec<Value> {
    let p = dir.join(INBOX);
    let list = std::fs::read_to_string(&p).ok().and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok()).unwrap_or_default();
    if !list.is_empty() { let _ = std::fs::write(&p, "[]"); }
    list
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn saves_loads_and_inbox() {
        let d = std::env::temp_dir().join(format!("life-store-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        assert_eq!(load(&d).unwrap()["data"], Value::Null, "no file yet");
        let s1 = save(&d, &json!({"v": 1}), true).unwrap();
        assert!(s1 > 0);
        save(&d, &json!({"v": 2}), true).unwrap();
        assert_eq!(load(&d).unwrap()["data"]["v"], 2);
        assert_eq!(std::fs::read_to_string(d.join("life.json.bak")).unwrap().contains("1"), true);
        assert!(save(&d, &json!([1]), false).is_err());
        inbox_add(&d, json!({"kind": "weight", "kg": 70})).unwrap();
        inbox_add(&d, json!({"kind": "water", "ml": 250})).unwrap();
        assert_eq!(inbox_take(&d).len(), 2);
        assert!(inbox_take(&d).is_empty(), "taken only once");
        // A sync folder gets the local data the first time.
        let local = d.join("local");
        save(&local, &json!({"v": 3}), false).unwrap();
        let f = folder(Some(d.join("sync")), Some(local.clone())).unwrap();
        assert_eq!(load(&f).unwrap()["data"]["v"], 3);
        assert_eq!(folder(None, Some(local.clone())), Some(local));
        let _ = std::fs::remove_dir_all(d);
    }
}
