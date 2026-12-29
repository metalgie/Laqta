//! Prepares the app before it is compiled. A command listed here can be used by the window only if
//! `capabilities/default.json` allows it; every command must be listed.

use tauri_build::{AppManifest, Attributes};

fn main() {
    let commands = AppManifest::new().commands(&["watch_captures", "picture_shown"]);
    if let Err(error) = tauri_build::try_build(Attributes::new().app_manifest(commands)) {
        println!("cargo::error={error:#}");
    }
}
