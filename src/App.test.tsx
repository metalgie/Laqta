import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";

// Stands in for the Rust half: remembers what the window asks, and can send it news.
const rust = vi.hoisted(() => ({
  asked: [] as string[],
  send: (message: unknown): void => {
    throw new Error(`the window is not listening for ${String(message)}`);
  },
  refuses: false,
}));

vi.mock("@tauri-apps/api/core", () => ({
  Channel: class {
    onmessage: (message: unknown) => void = () => undefined;
  },
  invoke: (command: string, args?: { news: { onmessage: (message: unknown) => void } }) => {
    rust.asked.push(command);
    if (args)
      rust.send = (message) => {
        args.news.onmessage(message);
      };
    return rust.refuses ? Promise.reject(new Error("no")) : Promise.resolve();
  },
}));

// The test page has no real drawing surface, so this records what would be drawn.
const drawn = vi.fn<(image: ImageData, x: number, y: number) => void>();

beforeEach(() => {
  rust.asked = [];
  rust.refuses = false;
  drawn.mockClear();
  vi.stubGlobal(
    "ImageData",
    class {
      constructor(
        public data: Uint8ClampedArray,
        public width: number,
        public height: number,
      ) {}
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    putImageData: drawn,
  } as unknown as RenderingContext);
});

/** A picture as Rust sends it: width, height, then four bytes for each dot. */
function picture(width: number, height: number, dots = width * height): ArrayBuffer {
  const bytes = new Uint8Array(8 + dots * 4).fill(7);
  const sizes = new DataView(bytes.buffer);
  sizes.setUint32(0, width, true);
  sizes.setUint32(4, height, true);
  return bytes.buffer;
}

test("before the first capture, the window says which keys to press", () => {
  render(<App />);
  expect(screen.getByText(/Alt \+ Shift \+ S/)).toBeTruthy();
  expect(screen.queryByRole("img")).toBeNull();
});

test("a capture is drawn at its full size, and Rust is told when it can be seen", async () => {
  render(<App />);
  act(() => {
    rust.send(picture(3, 2));
  });

  const canvas = screen.getByRole<HTMLCanvasElement>("img", { name: "Your captured screen" });
  expect([canvas.width, canvas.height]).toEqual([3, 2]);
  expect(drawn.mock.calls[0]?.[0]).toMatchObject({ width: 3, height: 2 });
  expect(drawn.mock.calls[0]?.[0].data).toHaveLength(24);
  await vi.waitFor(() => {
    expect(rust.asked).toContain("picture_shown");
  });
});

test("the next capture replaces the one before", () => {
  render(<App />);
  act(() => {
    rust.send(picture(3, 2));
  });
  act(() => {
    rust.send(picture(5, 4));
  });

  const canvas = screen.getByRole<HTMLCanvasElement>("img");
  expect([canvas.width, canvas.height]).toEqual([5, 4]);
});

test("a problem is shown without losing the picture, and the next capture clears it", () => {
  render(<App />);
  act(() => {
    rust.send(picture(3, 2));
  });
  act(() => {
    rust.send({ problem: "The screen could not be captured." });
  });
  expect(screen.getByRole("alert").textContent).toBe("The screen could not be captured.");
  expect(screen.getByRole("img")).toBeTruthy();

  act(() => {
    rust.send(picture(3, 2));
  });
  expect(screen.queryByRole("alert")).toBeNull();
});

test.each([
  ["cut short", picture(3, 2, 5)],
  ["too short to hold its size", new ArrayBuffer(3)],
  ["empty", picture(0, 0)],
  ["not a picture", "hello"],
])("a damaged picture (%s) is reported, not drawn", (_, message) => {
  render(<App />);
  act(() => {
    rust.send(message);
  });
  expect(screen.getByRole("alert").textContent).toMatch(/damaged/);
  expect(screen.queryByRole("img")).toBeNull();
});

test("the window says so when it cannot reach the Rust half", async () => {
  rust.refuses = true;
  render(<App />);
  expect((await screen.findByRole("alert")).textContent).toMatch(/Restart Laqta/);
});
