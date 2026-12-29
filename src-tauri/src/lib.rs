//! The Rust half of Laqta: the parts that talk to the computer itself.

/// Opens the app and keeps it running until its window is closed.
pub fn run() -> tauri::Result<()> {
    tauri::Builder::default().run(tauri::generate_context!())
}

pub fn wrong() -> u8 {
    "x".parse().unwrap()
}
