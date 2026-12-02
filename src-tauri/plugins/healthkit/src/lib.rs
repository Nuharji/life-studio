//! Apple Health on the iPhone, straight through HealthKit (ios/Sources/HealthKitPlugin.swift). The app's Rust code
//! calls it (`app.healthkit().call("readDays", …)`); there are no JavaScript commands of its own. On every other
//! platform each call answers „not available“, so the desktop app builds and runs unchanged.
//!
//! Calls (arguments and answers are JSON):
//! - `available` → `{"available": bool}` (false on iPad without Health, on the Mac, …)
//! - `authorize` → `{"granted": bool}` (asks once; iOS never tells whether reading was allowed)
//! - `readDays {"from": "2026-11-01", "to": "2026-11-30"}` → `{"days": {date: Day}, "workouts": [Workout]}` in the
//!   shape of `health::Day` / `health::Workout` of the app
//! - `write {"items": [{"id", "type", "value", "unit", "date"}]}` → `{"written": n}`; the items of the Shortcuts bridge
//!   (health-out.json), `id` keeps a sample from being written twice

use serde_json::Value;
use tauri::{
    plugin::{Builder, TauriPlugin},
    Manager, Runtime,
};

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_healthkit);

/// Access to HealthKit (`app.healthkit()`).
pub struct HealthKit<R: Runtime> {
    #[cfg(target_os = "ios")]
    handle: tauri::plugin::PluginHandle<R>,
    #[cfg(not(target_os = "ios"))]
    _r: std::marker::PhantomData<fn() -> R>,
}

impl<R: Runtime> HealthKit<R> {
    /// Runs one call of the Swift plugin.
    #[cfg(target_os = "ios")]
    pub fn call(&self, command: &str, args: Value) -> Result<Value, String> {
        self.handle.run_mobile_plugin::<Value>(command, args).map_err(|e| e.to_string())
    }

    #[cfg(not(target_os = "ios"))]
    pub fn call(&self, _command: &str, _args: Value) -> Result<Value, String> {
        Err("Apple Health can only be reached directly on the iPhone".into())
    }

    /// Whether HealthKit is there at all.
    pub fn available(&self) -> bool {
        self.call("available", Value::Object(Default::default()))
            .ok()
            .and_then(|v| v.get("available").and_then(Value::as_bool))
            .unwrap_or(false)
    }
}

pub trait HealthKitExt<R: Runtime> {
    fn healthkit(&self) -> &HealthKit<R>;
}

impl<R: Runtime, T: Manager<R>> HealthKitExt<R> for T {
    fn healthkit(&self) -> &HealthKit<R> { self.state::<HealthKit<R>>().inner() }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("healthkit")
        .setup(|app, api| {
            #[cfg(target_os = "ios")]
            let hk = HealthKit { handle: api.register_ios_plugin(init_plugin_healthkit)? };
            #[cfg(not(target_os = "ios"))]
            let hk = {
                let _ = api;
                HealthKit::<R> { _r: std::marker::PhantomData }
            };
            app.manage(hk);
            Ok(())
        })
        .build()
}
