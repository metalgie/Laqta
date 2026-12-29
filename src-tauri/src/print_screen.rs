//! Notices the Print Screen key. Windows keeps that key for its own tool, or gives it to nobody, even
//! when it accepts it as a shortcut; so Laqta watches the keyboard for it instead (ADR 3).

use handy_keys::{Hotkey, HotkeyManager, HotkeyState, Key, Modifiers, Result};
use std::thread;

/// Calls `pressed` for every press of Print Screen alone, which then reaches no other program. All
/// other keys, and Print Screen together with Alt or the Windows key, go on as usual and are not
/// kept. Calls `stopped` if the watching ends.
pub fn watch(
    pressed: impl Fn() + Send + 'static,
    stopped: impl FnOnce() + Send + 'static,
) -> Result<()> {
    let keyboard = HotkeyManager::new_with_blocking()?;
    keyboard.register(alone()?)?;
    thread::spawn(move || {
        while let Ok(event) = keyboard.recv() {
            if event.state == HotkeyState::Pressed {
                pressed();
            }
        }
        stopped();
    });
    Ok(())
}

fn alone() -> Result<Hotkey> {
    Hotkey::new(Modifiers::empty(), Key::PrintScreen)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_print_screen_alone_is_taken_from_other_programs() {
        let key = alone().unwrap();
        assert_eq!(key.key, Some(Key::PrintScreen));
        assert!(key.modifiers.matches(Modifiers::empty()));
        for held in [Modifiers::OPT_LEFT, Modifiers::CMD_LEFT, Modifiers::CTRL] {
            assert!(!key.modifiers.matches(held), "{held:?}");
        }
    }
}
