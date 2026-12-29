import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
  // The test page has no layout: say that the picture is shown at twice its size.
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    return new DOMRect(0, 0, this.width * 2, this.height * 2);
  });
  HTMLCanvasElement.prototype.setPointerCapture = () => undefined;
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
  for (const keys of ["Print Screen", "Alt + Shift + A", "Alt + Shift + S"]) {
    expect(screen.getByText(keys)).toBeTruthy();
  }
  expect(screen.queryByRole("img")).toBeNull();
});

test("the window says what to change when Windows keeps the Print Screen key for itself", () => {
  render(<App />);
  const help = screen.getByText(/Use the Print screen key to open screen capture/);
  expect(help.textContent).toMatch(/start Laqta again/);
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

function canvas(): HTMLCanvasElement {
  return screen.getByRole<HTMLCanvasElement>("img");
}

/** Shows a 40 by 30 picture and drags over it, from (20, 10) to (60, 40) on the page. */
function drag(end: "pointerUp" | "pointerCancel" | "none" = "pointerUp", button = 0): void {
  render(<App />);
  act(() => {
    rust.send(picture(40, 30));
  });
  fireEvent.pointerDown(canvas(), { clientX: 20, clientY: 10, button });
  fireEvent.pointerMove(canvas(), { clientX: 60, clientY: 40 });
  if (end !== "none") fireEvent[end](canvas(), { clientX: 60, clientY: 40 });
}

test("dragging over the picture keeps only that part, and the whole can come back", () => {
  drag();
  expect([canvas().width, canvas().height]).toEqual([20, 15]);
  expect(drawn.mock.lastCall?.[0]).toMatchObject({ width: 20, height: 15 });

  fireEvent.click(screen.getByRole("button", { name: "Whole picture" }));
  expect([canvas().width, canvas().height]).toEqual([40, 30]);
  expect(drawn.mock.lastCall?.[0]).toMatchObject({ width: 40, height: 30 });
  expect(screen.queryByRole("button")).toBeNull();
});

test("a part can be cropped again", () => {
  drag();
  fireEvent.pointerDown(canvas(), { clientX: 0, clientY: 0, button: 0 });
  fireEvent.pointerUp(canvas(), { clientX: 20, clientY: 20 });
  expect([canvas().width, canvas().height]).toEqual([10, 10]);
});

test("the area is outlined only while dragging", () => {
  drag("none");
  expect(screen.getByTestId("selection").style.width).toBe("40px");
  fireEvent.pointerUp(canvas(), { clientX: 60, clientY: 40 });
  expect(screen.queryByTestId("selection")).toBeNull();
});

test("Escape, an interrupted drag and the right button crop nothing", () => {
  drag("none");
  fireEvent.keyDown(window, { key: "Escape" });
  fireEvent.pointerUp(canvas(), { clientX: 60, clientY: 40 });
  expect(canvas().width).toBe(40);
  cleanup();

  drag("pointerCancel");
  expect(canvas().width).toBe(40);
  cleanup();

  drag("pointerUp", 2);
  expect(canvas().width).toBe(40);
});

test("a new capture arrives whole, even in the middle of a drag", () => {
  drag();
  act(() => {
    rust.send(picture(40, 30));
  });
  expect(canvas().width).toBe(40);

  fireEvent.pointerDown(canvas(), { clientX: 20, clientY: 10, button: 0 });
  act(() => {
    rust.send(picture(50, 30));
  });
  fireEvent.pointerUp(canvas(), { clientX: 60, clientY: 40 });
  expect(canvas().width).toBe(50);
});

test("a drag keeps its starting spot when the picture moves and shrinks meanwhile", () => {
  drag("none"); // started at the picture's dot (10, 5), shown at twice its size
  vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 100, 40, 30), // now lower on the page, and at its real size
  );
  fireEvent.pointerMove(canvas(), { clientX: 30, clientY: 120 });
  const { left, top, width, height } = screen.getByTestId("selection").style;
  expect([left, top, width, height]).toEqual(["10px", "105px", "20px", "15px"]);
  fireEvent.pointerUp(canvas(), { clientX: 30, clientY: 120 });
  expect([canvas().width, canvas().height]).toEqual([20, 15]);
});
