//! The see-through window over one screen, where the user drags an area or picks from a small bar.
//! `tauri.conf.json` makes it once, hidden, so it opens at once; it is only ever shown and hidden.
//! There, `contentProtected` tells Windows to leave it out of every capture.

use crate::capture::{self, Area};
use serde::Serialize;
use std::error::Error;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Instant;
use tauri::ipc::Channel;
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, State, Window, WindowEvent};

const WINDOW: &str = "picker";

/// What the window needs to know when it opens. `src/captures.ts` reads the same.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct Opening {
    bar: bool,
    width: u32,
    height: u32,
}

#[derive(Default)]
pub struct Picker(Mutex<Inside>);

#[derive(Default)]
struct Inside {
    window: Option<Channel<Option<Opening>>>,
    /// While open: what was shown, and the top left corner of the screen it covers.
    open: Option<(Opening, PhysicalPosition<i32>)>,
}

impl Picker {
    fn watch(&self, window: Channel<Option<Opening>>) {
        let mut inside = self.inside();
        tell(&window, inside.open.map(|(opening, _)| opening));
        inside.window = Some(window);
    }

    fn opened(&self, opening: Opening, corner: PhysicalPosition<i32>) {
        let mut inside = self.inside();
        inside.open = Some((opening, corner));
        if let Some(window) = &inside.window {
            tell(window, Some(opening));
        }
    }

    /// The corner of the screen it covered, or nothing if it was not open.
    fn closed(&self) -> Option<PhysicalPosition<i32>> {
        let mut inside = self.inside();
        let (_, corner) = inside.open.take()?;
        if let Some(window) = &inside.window {
            tell(window, None);
        }
        Some(corner)
    }

    /// Whether it is open but not exactly over its screen: Windows can move it to another screen
    /// (Win + Shift + arrow) or resize it (Win + Up). A drag there would picture the wrong area.
    fn astray(&self, corner: PhysicalPosition<i32>, size: PhysicalSize<u32>) -> bool {
        self.inside().open.is_some_and(|(opening, opened_at)| {
            corner != opened_at || size != PhysicalSize::new(opening.width, opening.height)
        })
    }

    fn inside(&self) -> MutexGuard<'_, Inside> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn tell(window: &Channel<Option<Opening>>, opening: Option<Opening>) {
    if let Err(error) = window.send(opening) {
        eprintln!("the picker did not get the news: {error}");
    }
}

/// Covers the screen the mouse is on. If the picker is open already, it moves there.
pub fn open(app: &AppHandle, bar: bool) -> Result<(), Box<dyn Error>> {
    let mouse = app.cursor_position()?;
    let screen = app
        .monitor_from_point(mouse.x, mouse.y)?
        .ok_or("no screen under the mouse")?;
    let window = app.get_webview_window(WINDOW).ok_or("the picker is gone")?;

    let (corner, size) = (*screen.position(), *screen.size());
    let picker = app.state::<Picker>();
    picker.closed(); // so that moving it to this screen is not taken for going astray
    window.unminimize()?; // or it would open out of sight
    // The place comes first: moving to a screen with another scaling changes the size.
    window.set_position(corner)?;
    window.set_size(size)?;
    let opening = Opening {
        bar,
        width: size.width,
        height: size.height,
    };
    picker.opened(opening, corner);
    window.show()?;
    window.set_focus()?;
    Ok(())
}

/// Hides the picker. Answers with the corner of the screen it covered, if it was open.
pub fn close(app: &AppHandle) -> Option<PhysicalPosition<i32>> {
    let corner = app.state::<Picker>().closed();
    let hidden = app.get_webview_window(WINDOW).map(|window| window.hide());
    if let Some(Err(error)) = hidden {
        eprintln!("the picker did not hide: {error}");
    }
    corner
}

/// The picker must never stay behind: over the screen without the keyboard, in another place than it
/// was opened, or as the last window.
pub fn on_window_event(window: &Window, event: &WindowEvent) {
    match (window.label(), event) {
        (WINDOW, WindowEvent::Focused(false)) => {
            close(window.app_handle());
        }
        // Opening it causes these events too, so what counts is where it is now.
        (WINDOW, WindowEvent::Moved(_) | WindowEvent::Resized(_)) => {
            if let (Ok(corner), Ok(size)) = (window.outer_position(), window.outer_size())
                && window.state::<Picker>().astray(corner, size)
            {
                close(window.app_handle());
            }
        }
        (WINDOW, WindowEvent::CloseRequested { api, .. }) => {
            api.prevent_close();
            close(window.app_handle());
        }
        ("main", WindowEvent::Destroyed) => window.app_handle().exit(0),
        _ => {}
    }
}

/// The picker's window calls this when it is ready, to hear when it opens and closes.
#[tauri::command]
pub fn watch_picker(openings: Channel<Option<Opening>>, picker: State<'_, Picker>) {
    picker.watch(openings);
}

/// The user chose an area, or no area for the whole screen.
#[tauri::command]
pub fn pick(app: AppHandle, area: Option<Area>) {
    if let Some(corner) = close(&app) {
        capture::start(app, Instant::now(), corner, area);
    }
}

#[tauri::command]
pub fn close_picker(app: AppHandle) {
    close(&app);
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Arc;
    use tauri::ipc::InvokeResponseBody;

    const OPENING: Opening = Opening {
        bar: true,
        width: 40,
        height: 30,
    };

    /// A stand-in for the picker's window, which keeps what it is told.
    fn window() -> (Channel<Option<Opening>>, Arc<Mutex<Vec<String>>>) {
        let told = Arc::new(Mutex::new(Vec::new()));
        let keep = told.clone();
        let channel = Channel::new(move |body| {
            if let InvokeResponseBody::Json(words) = body {
                keep.lock().unwrap().push(words);
            }
            Ok(())
        });
        (channel, told)
    }

    #[test]
    fn the_window_hears_when_it_opens_and_closes() {
        let picker = Picker::default();
        let (channel, told) = window();
        picker.watch(channel);
        picker.opened(OPENING, PhysicalPosition::new(-40, 0));
        assert_eq!(picker.closed(), Some(PhysicalPosition::new(-40, 0)));

        let open = r#"{"bar":true,"width":40,"height":30}"#;
        assert_eq!(*told.lock().unwrap(), ["null", open, "null"]);
    }

    #[test]
    fn a_window_that_was_not_ready_yet_still_opens() {
        let picker = Picker::default();
        picker.opened(OPENING, PhysicalPosition::new(0, 0));
        let (channel, told) = window();
        picker.watch(channel);
        assert_eq!(told.lock().unwrap().len(), 1);
        assert_ne!(told.lock().unwrap()[0], "null");
    }

    #[test]
    fn it_is_astray_only_while_open_and_not_exactly_over_its_screen() {
        let picker = Picker::default();
        let (corner, size) = (PhysicalPosition::new(-40, 0), PhysicalSize::new(40, 30));
        assert!(!picker.astray(corner, size), "closed");

        picker.opened(OPENING, corner);
        assert!(!picker.astray(corner, size), "where it was opened");
        assert!(picker.astray(PhysicalPosition::new(0, 0), size), "moved");
        assert!(picker.astray(corner, PhysicalSize::new(40, 28)), "resized");

        picker.closed();
        assert!(!picker.astray(PhysicalPosition::new(0, 0), size), "closed");
    }

    #[test]
    fn it_can_be_answered_only_once_for_each_opening() {
        let picker = Picker::default();
        assert_eq!(picker.closed(), None);
        picker.opened(OPENING, PhysicalPosition::new(0, 0));
        assert!(picker.closed().is_some());
        assert_eq!(picker.closed(), None);
    }
}
