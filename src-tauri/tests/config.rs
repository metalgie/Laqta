//! Guards the app's safety settings, so nobody can loosen them without a test failing.

use serde_json::Value;

#[test]
fn window_may_only_load_laqtas_own_content() {
    let config: Value = serde_json::from_str(include_str!("../tauri.conf.json"))
        .expect("tauri.conf.json is valid JSON");
    let csp = config["app"]["security"]["csp"]
        .as_str()
        .expect("a content security policy is set");

    assert!(csp.starts_with("default-src 'self';"), "policy was: {csp}");
    assert!(!csp.contains("https:"), "policy was: {csp}");
    assert!(!csp.contains('*'), "policy was: {csp}");
}
