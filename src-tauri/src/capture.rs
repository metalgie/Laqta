//! From the shortcut to a picture of the screen in Laqta's window.

use crate::desk::{Desk, News};
use std::error::Error;
use std::time::Instant;
use tauri::ipc::Channel;
use tauri::{App, AppHandle, Manager, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use xcap::Monitor;

/// Works in every app. `src/App.tsx` shows the same keys to the user.
const SHORTCUT: &str = "Alt+Shift+S";

/// Starts listening for the shortcut. If the keys are taken, the window says so.
pub fn listen(app: &App) {
    let listening = app
        .global_shortcut()
        .on_shortcut(SHORTCUT, |app, _, event| {
            if event.state == ShortcutState::Pressed {
                start(app.clone(), Instant::now());
            }
        });
    if let Err(error) = listening {
        eprintln!("the shortcut is not available: {error}");
        app.state::<Desk>().tell(News::Problem(
            "Alt + Shift + S is already in use, by another program or by a second Laqta. \
             Close it, then restart Laqta."
                .into(),
        ));
    }
}

/// The window calls this when it opens, to be sent every capture and problem.
#[tauri::command]
pub fn watch_captures(news: Channel<News>, desk: State<'_, Desk>) {
    desk.watch(news);
}

/// The window calls this when a new picture can be seen.
#[tauri::command]
pub fn picture_shown(desk: State<'_, Desk>) {
    if let Some(time) = desk.shown() {
        eprintln!("picture shown {} ms after the shortcut", time.as_millis());
    }
}

/// Captures away from the main thread, so the window never freezes.
fn start(app: AppHandle, pressed: Instant) {
    std::thread::spawn(move || {
        let desk = app.state::<Desk>();
        let Some(_capturing) = desk.begin() else {
            return; // the shortcut was pressed again before the last capture finished
        };
        // The picture is taken before the window comes forward. A window that is already showing is
        // in the picture too, until issue 10 settles how to keep it out.
        desk.tell(match take(&app) {
            Ok(picture) => {
                desk.pressed_at(pressed);
                picture
            }
            Err(error) => {
                eprintln!("the capture failed: {error}");
                News::Problem("The screen could not be captured. Please try again.".into())
            }
        });
        if let Err(error) = come_forward(&app) {
            eprintln!("the window did not come forward: {error}");
        }
    });
}

/// Takes a picture of the whole screen the mouse is on.
fn take(app: &AppHandle) -> Result<News, Box<dyn Error>> {
    let mouse = app.cursor_position()?;
    let screen = Monitor::from_point(mouse.x.floor() as i32, mouse.y.floor() as i32)?;
    let picture = screen.capture_image()?;
    Ok(News::picture(
        picture.width(),
        picture.height(),
        picture.as_raw(),
    ))
}

fn come_forward(app: &AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window("main") {
        window.unminimize()?;
        window.show()?;
        window.set_focus()?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// GitHub's computers have no real screen, so this runs only by hand. It keeps no picture.
    /// `cargo nextest run --manifest-path src-tauri/Cargo.toml --run-ignored only --no-capture`
    #[test]
    #[ignore = "needs a real screen"]
    fn every_screen_is_captured_at_its_full_size() {
        for screen in Monitor::all().unwrap() {
            let size = (screen.width().unwrap(), screen.height().unwrap());

            let start = Instant::now();
            let picture = screen.capture_image().unwrap();
            eprintln!("{size:?}: {} ms", start.elapsed().as_millis());

            assert_eq!(picture.dimensions(), size);
            let first = picture.get_pixel(0, 0);
            assert!(picture.pixels().any(|dot| dot != first), "all one colour");
            assert!(picture.pixels().all(|dot| dot.0[3] == 255), "see-through");
        }
    }
}
