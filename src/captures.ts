// What this file is for: the window's side of the conversation with src-tauri/src/capture.rs.
import { Channel, invoke } from "@tauri-apps/api/core";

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
