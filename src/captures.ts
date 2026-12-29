// What this file is for: the window's side of the conversation with src-tauri/src/capture.rs
// and picker.rs.
import { Channel, invoke } from "@tauri-apps/api/core";
import type { Area } from "./crop";

export interface Picture {
  width: number;
  height: number;
  /** Red, green, blue and alpha for every dot. */
  dots: Uint8ClampedArray<ArrayBuffer>;
}

export type News = { picture: Picture } | { problem: string };

/** Asks Rust to send every capture and problem from now on. */
export async function watchCaptures(tell: (news: News) => void): Promise<void> {
  const news = new Channel<unknown>();
  news.onmessage = (message) => {
    tell(readNews(message));
  };
  await invoke("watch_captures", { news });
}

/** Tells Rust that a new picture can be seen, so it can time the capture. */
export async function pictureShown(): Promise<void> {
  await invoke("picture_shown");
}

/** What the picker covers: a screen this many dots wide and high, with or without the bar. */
export interface Opening {
  bar: boolean;
  width: number;
  height: number;
}

/** Asks Rust to say when the picker opens, and with null when it closes, from now on. */
export async function watchPicker(tell: (opening: Opening | null) => void): Promise<void> {
  const openings = new Channel<Opening | null>();
  openings.onmessage = tell;
  await invoke("watch_picker", { openings });
}

/** Captures this area of the screen under the picker, or all of it, and closes the picker. */
export async function pick(area?: Area): Promise<void> {
  await invoke("pick", { area: area ?? null });
}

export async function closePicker(): Promise<void> {
  await invoke("close_picker");
}

/** A picture arrives as its width and height, four bytes each, and then its dots. */
function readNews(message: unknown): News {
  if (message instanceof ArrayBuffer && message.byteLength > 8) {
    const sizes = new DataView(message);
    const width = sizes.getUint32(0, true);
    const height = sizes.getUint32(4, true);
    const dots = new Uint8ClampedArray(message, 8);
    if (dots.length === width * height * 4) return { picture: { width, height, dots } };
  }
  if (typeof message === "object" && message !== null && "problem" in message) {
    return { problem: String(message.problem) };
  }
  return { problem: "The picture arrived damaged. Please capture again." };
}
