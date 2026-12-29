//! Guards the app's safety settings: any change to them, looser or tighter, fails here first.
//! If a change is on purpose, update the expected value in the same pull request and say why.

use serde_json::{Value, json};
use std::fs;
use std::path::Path;

fn read(file: &Path) -> Value {
    serde_json::from_str(&fs::read_to_string(file).unwrap_or_default()).unwrap_or_default()
}

#[test]
fn the_window_follows_exactly_the_agreed_safety_policy() {
    let config = read(&Path::new(env!("CARGO_MANIFEST_DIR")).join("tauri.conf.json"));

    assert_eq!(
        config["app"]["security"],
        json!({
            "csp": "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src ipc: http://ipc.localhost"
        })
    );
}

#[test]
fn no_other_config_file_can_override_the_safety_policy() {
    // Tauri merges files such as tauri.windows.conf.json over the main one.
    let configs: Vec<String> = fs::read_dir(env!("CARGO_MANIFEST_DIR"))
        .unwrap()
        .map(|file| file.unwrap().file_name().to_string_lossy().to_lowercase())
        .filter(|name| name.starts_with("tauri."))
        .collect();

    assert_eq!(configs, ["tauri.conf.json"]);
}

#[test]
fn each_window_holds_only_the_permissions_it_uses() {
    let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("capabilities");
    let mut granted: Vec<Value> = fs::read_dir(folder)
        .unwrap()
        .map(|file| read(&file.unwrap().path()))
        .map(|file| json!([file["windows"], file["permissions"], file["remote"]]))
        .collect();
    granted.sort_by_key(|grant| grant[0].to_string());

    // One file for each window, with no outside addresses, and only Laqta's own commands. The main
    // window waits for captures and says when one can be seen. The picker over the screen hears when
    // it opens and answers with what the user chose; it never gets a picture.
    let main = ["allow-watch-captures", "allow-picture-shown"];
    let picker = ["allow-watch-picker", "allow-pick", "allow-close-picker"];
    assert_eq!(
        granted,
        [
            json!([["main"], main, null]),
            json!([["picker"], picker, null])
        ]
    );
}

#[test]
fn the_picker_stays_out_of_every_capture() {
    let config = read(&Path::new(env!("CARGO_MANIFEST_DIR")).join("tauri.conf.json"));
    let picker = &config["app"]["windows"][1];
    assert_eq!(picker["label"], "picker");
    assert_eq!(picker["contentProtected"], true);
    assert_eq!(picker["visible"], false);
}

/// Minimised, it would stay out of sight at the next shortcut. Maximised, it would not fit its screen.
#[test]
fn windows_cannot_minimise_or_maximise_the_picker() {
    let config = read(&Path::new(env!("CARGO_MANIFEST_DIR")).join("tauri.conf.json"));
    let picker = &config["app"]["windows"][1];
    assert_eq!(picker["minimizable"], false);
    assert_eq!(picker["maximizable"], false);
}
