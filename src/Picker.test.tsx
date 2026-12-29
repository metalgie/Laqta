import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { Picker } from "./Picker";

/** A stand-in for the Rust half: it opens and closes the picker, and keeps what it is asked. */
const rust = vi.hoisted(() => ({
  asked: [] as [string, unknown][],
  open: (opening: unknown): void => {
    throw new Error(`the picker is not listening for ${String(opening)}`);
  },
}));

vi.mock("@tauri-apps/api/core", () => ({
  Channel: class {
    set onmessage(receive: (opening: unknown) => void) {
      rust.open = receive;
    }
  },
  invoke: (command: string, given?: object) => {
    if (command !== "watch_picker") {
      rust.asked.push([command, given]);
      rust.open(null);
    }
    return Promise.resolve();
  },
}));

beforeEach(() => {
  rust.asked = [];
  // The test page has no layout: say that the picker covers 1000 by 500, a quarter of the screen's dots.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 1000, 500),
  );
  HTMLElement.prototype.setPointerCapture = () => undefined;
});

function open(bar: boolean): void {
  render(<Picker />);
  reopen(bar);
}

function reopen(bar: boolean): void {
  act(() => {
    rust.open({ bar, width: 4000, height: 2000 });
  });
}

function drag(): void {
  const surface = screen.getByTestId("surface");
  fireEvent.pointerDown(surface, { clientX: 100, clientY: 50, button: 0 });
  fireEvent.pointerMove(surface, { clientX: 200, clientY: 150 });
}

const drop = () =>
  fireEvent.pointerUp(screen.getByTestId("surface"), { clientX: 200, clientY: 150 });

test("nothing shows until Rust opens the picker", () => {
  render(<Picker />);
  expect(screen.queryByTestId("surface")).toBeNull();
});

test("with the bar open, a drag picks that area straight away, in the screen's own dots", () => {
  open(true);
  expect(screen.getByRole("button", { name: "Area" }).getAttribute("aria-pressed")).toBe("true");
  drag();
  expect(screen.queryByRole("toolbar")).toBeNull(); // out of the way while dragging
  expect(rust.asked).toEqual([]);
  drop();
  expect(rust.asked).toEqual([
    ["pick", { area: { left: 400, top: 200, width: 400, height: 400 } }],
  ]);
  expect(screen.queryByTestId("surface")).toBeNull();
});

test("a drag into the last corner takes the last dots, where the mouse can go no further", () => {
  open(true);
  const surface = screen.getByTestId("surface");
  fireEvent.pointerDown(surface, { clientX: 100, clientY: 50, button: 0 });
  // The mouse stops on the screen's last dot: 3999 of 4000 across, and 1999 of 2000 down.
  fireEvent.pointerUp(surface, { clientX: 3999 / 4, clientY: 1999 / 4 });
  expect(rust.asked).toEqual([
    ["pick", { area: { left: 400, top: 200, width: 3600, height: 1800 } }],
  ]);
});

test("the bar can take the whole screen", () => {
  open(true);
  fireEvent.click(screen.getByRole("button", { name: "Whole screen" }));
  expect(rust.asked).toEqual([["pick", { area: null }]]);
});

test("the fast shortcut shows no bar, only the area to drag", () => {
  open(false);
  expect(screen.queryByRole("toolbar")).toBeNull();
  drag();
  drop();
  expect(rust.asked).toHaveLength(1);
});

test("Escape and the close button leave without a picture, even in the middle of a drag", () => {
  open(true);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(rust.asked).toEqual([["close_picker", undefined]]);

  reopen(true);
  drag();
  fireEvent.keyDown(window, { key: "Escape" });
  expect(rust.asked).toHaveLength(2);
  expect(rust.asked[1]).toEqual(["close_picker", undefined]);
  expect(screen.queryByTestId("surface")).toBeNull();
});

test("the right button does not open a web browser's menu over the screen", () => {
  open(true);
  for (const part of [screen.getByTestId("surface"), screen.getByRole("toolbar")]) {
    expect(fireEvent.contextMenu(part)).toBe(false); // false: the menu was stopped
  }
});

test("a plain click picks nothing and leaves the bar open", () => {
  open(true);
  const surface = screen.getByTestId("surface");
  fireEvent.pointerDown(surface, { clientX: 100, clientY: 50, button: 0 });
  fireEvent.pointerUp(surface, { clientX: 100, clientY: 50 });
  expect(rust.asked).toEqual([]);
  expect(screen.getByRole("toolbar")).toBeTruthy();
});

test("opening again starts afresh, without the last unfinished drag", () => {
  open(true);
  drag();
  reopen(false);
  expect(screen.queryByTestId("selection")).toBeNull();
  drop();
  expect(rust.asked).toEqual([]);
});
