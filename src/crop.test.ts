import { expect, test } from "vitest";
import type { Picture } from "./captures";
import { crop, selected } from "./crop";

// A 4 by 3 picture. Every dot says where it is: its column, its row, 0, 255.
const picture: Picture = { width: 4, height: 3, dots: new Uint8ClampedArray(4 * 3 * 4) };
for (let dot = 0; dot < 12; dot++) {
  picture.dots.set([dot % 4, Math.floor(dot / 4), 0, 255], dot * 4);
}

test("a crop holds exactly the dots of its area", () => {
  const part = crop(picture, { left: 1, top: 1, width: 2, height: 2 });
  expect([part.width, part.height]).toEqual([2, 2]);
  expect([...part.dots]).toEqual([1, 1, 0, 255, 2, 1, 0, 255, 1, 2, 0, 255, 2, 2, 0, 255]);
  expect(picture.dots).toHaveLength(48); // the whole picture is untouched
});

test("a crop keeps nothing of the rest in memory", () => {
  expect(crop(picture, { left: 0, top: 0, width: 1, height: 1 }).dots.buffer.byteLength).toBe(4);
});

// The picture is 4000 by 2000, shown at a quarter of its size, 100 right and 50 down.
const shown = { left: 100, top: 50, width: 1000, height: 500 };
const large = { width: 4000, height: 2000 };

test("a dragged area is measured in the picture's own dots", () => {
  const area = selected({ x: 200, y: 100 }, { x: 300, y: 150 }, shown, large);
  expect(area).toEqual({ left: 400, top: 200, width: 400, height: 200 });
});

test("dragging up and to the left works the same", () => {
  const area = selected({ x: 300, y: 150 }, { x: 200, y: 100 }, shown, large);
  expect(area).toEqual({ left: 400, top: 200, width: 400, height: 200 });
});

test("a drag that leaves the picture stops at its edge", () => {
  const area = selected({ x: 600, y: 300 }, { x: 9999, y: 9999 }, shown, large);
  expect(area).toEqual({ left: 2000, top: 1000, width: 2000, height: 1000 });
});

test("a dot that is only partly covered is kept", () => {
  const area = selected({ x: 100.3, y: 50.3 }, { x: 110.3, y: 60.3 }, shown, large);
  expect(area).toEqual({ left: 1, top: 1, width: 41, height: 41 });
});

test.each([
  ["a click", { x: 200, y: 100 }],
  ["a shaky click", { x: 203, y: 103 }],
  ["a flat line", { x: 400, y: 101 }],
])("%s selects nothing", (_, to) => {
  expect(selected({ x: 200, y: 100 }, to, shown, large)).toBeUndefined();
});

test("a drag beside the picture selects nothing", () => {
  expect(selected({ x: 0, y: 0 }, { x: 90, y: 400 }, shown, large)).toBeUndefined();
});
