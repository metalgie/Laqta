//! From the shortcuts to a picture of the screen in Laqta's window.

use crate::desk::{Desk, News};
use crate::{picker, print_screen};
use serde::Deserialize;
use std::error::Error;
use std::time::Instant;
use tauri::ipc::Channel;
use tauri::{App, AppHandle, Manager, PhysicalPosition, State};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
use xcap::Monitor;

type Action = fn(&AppHandle);

/// Each works in every app: the keys, their name for the user, and what they do. Print Screen opens
/// the picker with its bar. `src/App.tsx` shows the same keys to the user.
const SHORTCUTS: [(&str, &str, Action); 2] = [
    ("Alt+Shift+A", "Alt + Shift + A", |app| {
        open_picker(app, false);
    }),
    ("Alt+Shift+S", "Alt + Shift + S", whole_screen),
];

/// Part of a screen, in its own dots, counted from its top left corner.
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
pub struct Area {
    left: u32,
    top: u32,
    width: u32,
    height: u32,
}

/// Starts listening for the shortcuts. If keys are taken, the window says which; the others work.
pub fn listen(app: &App) {
    let mut taken = Vec::new();
    for (keys, name, action) in SHORTCUTS {
        let listening = app
            .global_shortcut()
            .on_shortcut(keys, move |app, _, event| {
                if event.state == ShortcutState::Pressed {
                    action(app);
                }
            });
        if let Err(error) = listening {
            eprintln!("{name} is not available: {error}");
            taken.push(name);
        }
    }
    let taken = keys_taken(&taken);
    let lost = print_screen_lost(taken.as_deref());
    if let Some(problem) = taken {
        app.state::<Desk>().tell(News::Problem(problem));
    }

    let (pressed, stopped) = (app.handle().clone(), app.handle().clone());
    let stopped = {
        let lost = lost.clone();
        move || stopped.state::<Desk>().tell(News::Problem(lost))
    };
    let watching = print_screen::watch(
        move || {
            let app = pressed.clone();
            let opening = pressed.run_on_main_thread(move || open_picker(&app, true));
            if let Err(error) = opening {
                eprintln!("the picker was not asked to open: {error}");
            }
        },
        stopped,
    );
    if let Err(error) = watching {
        eprintln!("Print Screen is not available: {error}");
        app.state::<Desk>().tell(News::Problem(lost));
    }
}

/// The window shows one problem at a time, so this repeats the one about taken keys.
fn print_screen_lost(taken: Option<&str>) -> String {
    let advice = taken.unwrap_or("Restart Laqta, or use the other keys.");
    format!("Laqta cannot notice the Print Screen key. {advice}")
}

fn keys_taken(names: &[&str]) -> Option<String> {
    if names.is_empty() {
        return None;
    }
    Some(format!(
        "Already in use, by another program or by a second Laqta: {}. Close it, then restart Laqta.",
        names.join(", ")
    ))
}

fn open_picker(app: &AppHandle, bar: bool) {
    if let Err(error) = picker::open(app, bar) {
        eprintln!("the picker did not open: {error}");
        fail(app);
    }
}

fn whole_screen(app: &AppHandle) {
    let pressed = Instant::now();
    match app.cursor_position() {
        Ok(mouse) => {
            let mouse = PhysicalPosition::new(mouse.x.floor() as i32, mouse.y.floor() as i32);
            start(app.clone(), pressed, mouse, None);
        }
        Err(error) => {
            eprintln!("the mouse was not found: {error}");
            fail(app);
        }
    }
}

/// Tells the user that there is no picture.
fn fail(app: &AppHandle) {
    app.state::<Desk>().tell(News::Problem(
        "The screen could not be captured. Please try again.".into(),
    ));
    come_forward(app);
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
        eprintln!(
            "picture shown {} ms after it was asked for",
            time.as_millis()
        );
    }
}

/// Captures the screen at this place, or only an area of it. It runs away from the main thread, so
/// the window never freezes.
pub fn start(app: AppHandle, asked: Instant, at: PhysicalPosition<i32>, area: Option<Area>) {
    picker::close(&app); // Alt + Shift + S works while the picker is open, too
    std::thread::spawn(move || {
        let desk = app.state::<Desk>();
        let Some(_capturing) = desk.begin() else {
            return; // the last capture has not finished yet
        };
        // The picture is taken before the window comes forward. A window that is already showing is
        // in the picture too, until issue 10 settles how to keep it out.
        match take(at, area) {
            Ok(picture) => {
                desk.pressed_at(asked);
                desk.tell(picture);
                come_forward(&app);
            }
            Err(error) => {
                eprintln!("the capture failed: {error}");
                fail(&app);
            }
        }
    });
}

fn take(at: PhysicalPosition<i32>, area: Option<Area>) -> Result<News, Box<dyn Error>> {
    let screen = Monitor::from_point(at.x, at.y)?;
    let picture = match area {
        None => screen.capture_image()?,
        Some(area) => {
            let area = fit(area, screen.width()?, screen.height()?)
                .ok_or("the area is outside the screen")?;
            screen.capture_region(area.left, area.top, area.width, area.height)?
        }
    };
    Ok(News::picture(
        picture.width(),
        picture.height(),
        picture.as_raw(),
    ))
}

/// The part of the area that is on a screen of this size.
fn fit(area: Area, width: u32, height: u32) -> Option<Area> {
    let area = Area {
        width: area.width.min(width.saturating_sub(area.left)),
        height: area.height.min(height.saturating_sub(area.top)),
        ..area
    };
    (area.width > 0 && area.height > 0).then_some(area)
}

fn come_forward(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let result = window
        .unminimize()
        .and_then(|()| window.show())
        .and_then(|()| window.set_focus());
    if let Err(error) = result {
        eprintln!("the window did not come forward: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn area(left: u32, top: u32, width: u32, height: u32) -> Area {
        Area {
            left,
            top,
            width,
            height,
        }
    }

    #[test]
    fn an_area_never_reaches_past_the_screen() {
        assert_eq!(fit(area(1, 2, 3, 4), 40, 30), Some(area(1, 2, 3, 4)));
        assert_eq!(fit(area(0, 0, 40, 30), 40, 30), Some(area(0, 0, 40, 30)));
        assert_eq!(
            fit(area(30, 20, 99, 99), 40, 30),
            Some(area(30, 20, 10, 10))
        );
        assert_eq!(
            fit(area(30, 20, u32::MAX, 1), 40, 30),
            Some(area(30, 20, 10, 1))
        );
    }

    #[test]
    fn an_area_with_nothing_on_the_screen_is_refused() {
        assert_eq!(fit(area(40, 0, 5, 5), 40, 30), None);
        assert_eq!(fit(area(0, 99, 5, 5), 40, 30), None);
        assert_eq!(fit(area(0, 0, 0, 5), 40, 30), None);
    }

    #[test]
    fn the_user_hears_exactly_which_keys_are_taken() {
        assert_eq!(keys_taken(&[]), None);
        let words = keys_taken(&["Alt + Shift + S", "Alt + Shift + A"]).unwrap();
        assert!(
            words.contains("Alt + Shift + S, Alt + Shift + A"),
            "{words}"
        );
    }

    #[test]
    fn losing_print_screen_does_not_hide_that_other_keys_are_taken() {
        assert!(print_screen_lost(None).contains("use the other keys"));
        let words = print_screen_lost(Some("Alt + Shift + A is taken."));
        assert!(words.contains("Print Screen"), "{words}");
        assert!(words.contains("Alt + Shift + A is taken."), "{words}");
    }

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
