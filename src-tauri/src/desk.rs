//! Where news for the window waits: the latest picture, or what went wrong.

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};
use tauri::ipc::{Channel, InvokeResponseBody, IpcResponse};

/// One message for the window.
#[derive(Clone)]
pub enum News {
    /// The width and height, four bytes each, then red, green, blue and alpha for every dot.
    Picture(Vec<u8>),
    /// What went wrong, in words the user can act on.
    Problem(String),
}

impl News {
    pub fn picture(width: u32, height: u32, dots: &[u8]) -> Self {
        let mut bytes = Vec::with_capacity(8 + dots.len());
        bytes.extend(width.to_le_bytes());
        bytes.extend(height.to_le_bytes());
        bytes.extend(dots);
        Self::Picture(bytes)
    }
}

impl IpcResponse for News {
    fn body(self) -> tauri::Result<InvokeResponseBody> {
        Ok(match self {
            Self::Picture(bytes) => InvokeResponseBody::Raw(bytes),
            Self::Problem(problem) => {
                InvokeResponseBody::Json(serde_json::json!({ "problem": problem }).to_string())
            }
        })
    }
}

/// Keeps the latest news, so a window that opens late or reloads still gets it.
#[derive(Default)]
pub struct Desk {
    state: Mutex<State>,
    capturing: AtomicBool,
}

#[derive(Default)]
struct State {
    window: Option<Channel<News>>,
    latest: Option<News>,
    pressed: Option<Instant>,
}

impl Desk {
    /// Sends all news to this window from now on, starting with the latest.
    pub fn watch(&self, window: Channel<News>) {
        let mut state = self.state();
        if let Some(news) = state.latest.clone() {
            send(&window, news);
        }
        state.window = Some(window);
    }

    pub fn tell(&self, news: News) {
        let mut state = self.state();
        if let Some(window) = &state.window {
            send(window, news.clone());
        }
        state.latest = Some(news);
    }

    /// Claims the one place for a capture, until the result is dropped. None if it is taken.
    pub fn begin(&self) -> Option<Capturing<'_>> {
        if self.capturing.swap(true, Ordering::AcqRel) {
            return None; // no guard may be made here: dropping it would free the place
        }
        Some(Capturing(&self.capturing))
    }

    /// Starts timing: the shortcut was pressed at this moment.
    pub fn pressed_at(&self, moment: Instant) {
        self.state().pressed = Some(moment);
    }

    /// How long the picture took from the shortcut to the screen. Answers once for each capture.
    pub fn shown(&self) -> Option<Duration> {
        self.state().pressed.take().map(|moment| moment.elapsed())
    }

    fn state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Held while a capture runs.
pub struct Capturing<'a>(&'a AtomicBool);

impl Drop for Capturing<'_> {
    fn drop(&mut self) {
        self.0.store(false, Ordering::Release);
    }
}

fn send(window: &Channel<News>, news: News) {
    if let Err(error) = window.send(news) {
        eprintln!("the window did not get the news: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};

    type Received = Arc<Mutex<Vec<InvokeResponseBody>>>;

    /// A stand-in for the window, which keeps what it is sent.
    fn window() -> (Channel<News>, Received) {
        let received = Received::default();
        let keep = received.clone();
        let channel = Channel::new(move |body| {
            keep.lock().unwrap().push(body);
            Ok(())
        });
        (channel, received)
    }

    fn sizes(received: &Received) -> Vec<usize> {
        let sent = received.lock().unwrap();
        sent.iter()
            .map(|body| match body {
                InvokeResponseBody::Raw(bytes) => bytes.len(),
                InvokeResponseBody::Json(_) => 0,
            })
            .collect()
    }

    #[test]
    fn a_picture_carries_its_size_and_then_its_dots() {
        let News::Picture(bytes) = News::picture(2, 1, &[1, 2, 3, 4, 5, 6, 7, 8]) else {
            panic!("not a picture");
        };
        assert_eq!(bytes, [2, 0, 0, 0, 1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8]);
    }

    #[test]
    fn a_problem_is_sent_as_words() {
        let desk = Desk::default();
        let (channel, received) = window();
        desk.watch(channel);
        desk.tell(News::Problem("It \"broke\".".into()));

        let sent = received.lock().unwrap();
        let [InvokeResponseBody::Json(words)] = sent.as_slice() else {
            panic!("expected one message in words");
        };
        assert_eq!(words, r#"{"problem":"It \"broke\"."}"#);
    }

    #[test]
    fn news_from_before_the_window_was_ready_is_not_lost() {
        let desk = Desk::default();
        desk.tell(News::picture(1, 1, &[0; 4]));
        let (channel, received) = window();
        desk.watch(channel);
        assert_eq!(sizes(&received), [12]);
    }

    #[test]
    fn a_reloaded_window_gets_the_latest_picture_again() {
        let desk = Desk::default();
        let (first, old) = window();
        desk.watch(first);
        desk.tell(News::picture(1, 1, &[0; 4]));
        desk.tell(News::picture(2, 1, &[0; 8]));

        let (second, new) = window();
        desk.watch(second);
        desk.tell(News::picture(3, 1, &[0; 12]));

        assert_eq!(sizes(&old), [12, 16]);
        assert_eq!(sizes(&new), [16, 20]);
    }

    #[test]
    fn each_capture_is_timed_once() {
        let desk = Desk::default();
        assert!(desk.shown().is_none());
        desk.pressed_at(Instant::now());
        assert!(desk.shown().is_some());
        assert!(desk.shown().is_none());
    }

    #[test]
    fn only_one_capture_runs_at_a_time() {
        let desk = Desk::default();
        let first = desk.begin();
        assert!(first.is_some());
        assert!(desk.begin().is_none());
        assert!(
            desk.begin().is_none(),
            "being refused must not free the place"
        );
        drop(first);
        assert!(desk.begin().is_some());
    }
}
