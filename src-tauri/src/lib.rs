//! The Rust half of Laqta: the parts that talk to the computer itself.

mod capture;
mod desk;
mod front;
mod picker;
mod print_screen;

use tauri::plugin::{self, TauriPlugin};
use tauri::{Manager, Url, Wry};

/// Opens the app and keeps it running until its main window is closed.
pub fn run() -> tauri::Result<()> {
    tauri::Builder::default()
        // Otherwise Tauri takes the raw keys while Laqta's window is in front, and `print_screen` sees none.
        .device_event_filter(tauri::DeviceEventFilter::Always)
        .plugin(stay_inside())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(desk::Desk::default())
        .manage(picker::Picker::default())
        .on_window_event(picker::on_window_event)
        .invoke_handler(tauri::generate_handler![
            capture::watch_captures,
            capture::picture_shown,
            picker::watch_picker,
            picker::pick,
            picker::close_picker
        ])
        .setup(|app| {
            capture::listen(app);
            Ok(())
        })
        .run(tauri::generate_context!())
}

/// Keeps the window on Laqta's own pages, so nothing in it can carry a capture to another address.
fn stay_inside() -> TauriPlugin<Wry> {
    plugin::Builder::new("stay-inside")
        .on_navigation(|window, address| {
            let dev_server = window.config().build.dev_url.as_ref();
            is_own_page(address, dev_server.filter(|_| tauri::is_dev()))
        })
        .build()
}

/// Whether an address is one of Laqta's own pages, the only ones its window may show.
/// `dev_server` is where the pages come from while developing; the released app has none.
fn is_own_page(address: &Url, dev_server: Option<&Url>) -> bool {
    let built_in = matches!(
        (address.scheme(), address.host_str(), address.port()),
        ("http", Some("tauri.localhost"), None) | ("tauri", Some("localhost"), None)
    );
    built_in || dev_server.is_some_and(|server| server.origin() == address.origin())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn allowed(address: &str, dev_server: Option<&str>) -> bool {
        let dev_server = dev_server.map(|url| Url::parse(url).unwrap());
        is_own_page(&Url::parse(address).unwrap(), dev_server.as_ref())
    }

    #[test]
    fn the_released_app_shows_only_its_built_in_pages() {
        assert!(allowed("http://tauri.localhost/", None)); // Windows
        assert!(allowed("tauri://localhost/index.html", None)); // Mac

        assert!(!allowed("https://outside.example/", None));
        assert!(!allowed("http://tauri.localhost.outside.example/", None));
        assert!(!allowed("http://tauri.localhost:9999/", None)); // another program on this PC
        assert!(!allowed("http://localhost:1420/", None));
        assert!(!allowed("file:///C:/Users/someone/secret.txt", None));
    }

    #[test]
    fn while_developing_the_development_server_is_allowed_too() {
        let server = Some("http://localhost:1420/");
        assert!(allowed("http://localhost:1420/", server));
        assert!(allowed("http://tauri.localhost/", server));

        assert!(!allowed("http://localhost:9999/", server));
        assert!(!allowed("https://outside.example/", server));
    }
}
