// The Swift part (ios/) is built and linked only when the target is iOS.
fn main() {
    tauri_plugin::Builder::new(&[]).ios_path("ios").build();
}
