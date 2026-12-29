//! Laqta's main window: keeps it out of the pictures, and brings it to the front on the screen the
//! user is working on.

use std::time::Duration;
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};

/// Windows needs a few repaints before it leaves a window out of pictures.
const REPAINTS: Duration = Duration::from_millis(60);

/// Takes a picture without Laqta's window in it: what is behind it is pictured instead. The user
/// still sees the window, and before and after this moment other programs can picture it.
pub fn without_window<T>(app: &AppHandle, take: impl FnOnce() -> T) -> T {
    let window = app.get_webview_window("main").filter(|window| {
        window.is_visible().unwrap_or(true) && !window.is_minimized().unwrap_or(false)
    });
    let Some(window) = window else {
        return take();
    };
    let leave_out = |out| {
        // Asking for something afterwards waits until it is done.
        let done = window.set_content_protected(out);
        if let Err(error) = done.and_then(|()| window.is_visible()) {
            eprintln!("the window may be in the picture: {error}");
        }
    };
    leave_out(true);
    std::thread::sleep(REPAINTS);
    let picture = take();
    leave_out(false);
    picture
}

/// Shows the window over everything else. `at` is a place on the screen it must be on; without one
/// it stays where it was.
pub fn come_forward(app: &AppHandle, at: Option<PhysicalPosition<i32>>) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let result = window.unminimize().and_then(|()| {
        if let Some(Err(error)) = at.map(|at| go_to_screen(&window, at)) {
            eprintln!("the window stayed on its screen: {error}"); // it can still be shown there
        }
        window.show()?;
        window.set_focus()
    });
    if let Err(error) = result {
        eprintln!("the window did not come forward: {error}");
    }
}

/// Moves the window to the middle of the screen with this place. If it is there already, it stays
/// exactly where the user put it.
fn go_to_screen(window: &WebviewWindow, at: PhysicalPosition<i32>) -> tauri::Result<()> {
    let Some(screen) = window.monitor_from_point(at.x.into(), at.y.into())? else {
        return Ok(());
    };
    let now = window.current_monitor()?;
    if now.is_some_and(|now| now.position() == screen.position()) {
        return Ok(());
    }

    let filled_the_screen = window.is_maximized()?;
    if filled_the_screen {
        window.unmaximize()?;
    }
    let free = screen.work_area(); // without the taskbar
    let zoom = screen.scale_factor() / window.scale_factor()?;
    let (corner, size) = middle(free.position, free.size, window.outer_size()?, zoom);
    // Windows resizes a window that reaches a screen with another scaling, so the second time counts.
    for _ in 0..2 {
        let (outer, inner) = (window.outer_size()?, window.inner_size()?);
        window.set_size(PhysicalSize::new(
            size.width.saturating_sub(outer.width - inner.width),
            size.height.saturating_sub(outer.height - inner.height),
        ))?;
        window.set_position(corner)?;
    }
    if filled_the_screen {
        window.maximize()?;
    }
    Ok(())
}

/// Where a window of this size goes to be in the middle of a screen: as large as it was to the eye,
/// but never larger than the screen.
fn middle(
    corner: PhysicalPosition<i32>,
    screen: PhysicalSize<u32>,
    window: PhysicalSize<u32>,
    zoom: f64,
) -> (PhysicalPosition<i32>, PhysicalSize<u32>) {
    let fit = |length: u32, most: u32| ((f64::from(length) * zoom).round() as u32).min(most);
    let size = PhysicalSize::new(
        fit(window.width, screen.width),
        fit(window.height, screen.height),
    );
    let corner = PhysicalPosition::new(
        corner.x + ((screen.width - size.width) / 2) as i32,
        corner.y + ((screen.height - size.height) / 2) as i32,
    );
    (corner, size)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn placed(corner: (i32, i32), screen: (u32, u32), window: (u32, u32), zoom: f64) -> [i64; 4] {
        let (corner, size) = middle(corner.into(), screen.into(), window.into(), zoom);
        [
            corner.x.into(),
            corner.y.into(),
            size.width.into(),
            size.height.into(),
        ]
    }

    #[test]
    fn the_window_goes_to_the_middle_of_the_screen() {
        assert_eq!(
            placed((0, 0), (1000, 800), (400, 200), 1.0),
            [300, 300, 400, 200]
        );
        // A screen to the left of the main one, with a taskbar at the top.
        assert_eq!(
            placed((-1000, 40), (1000, 760), (400, 200), 1.0),
            [-700, 320, 400, 200]
        );
    }

    #[test]
    fn the_window_looks_as_large_on_a_screen_with_other_scaling() {
        assert_eq!(
            placed((0, 0), (1000, 800), (400, 200), 1.5),
            [200, 250, 600, 300]
        );
    }

    #[test]
    fn the_window_is_never_larger_than_the_screen() {
        assert_eq!(
            placed((5, 6), (1000, 800), (900, 700), 1.5),
            [5, 6, 1000, 800]
        );
    }
}
