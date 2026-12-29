// What this file is for: the sums behind cropping, from a drag on the page to a smaller picture.
import type { Picture } from "./captures";

export interface Point {
  x: number;
  y: number;
}

export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** A drag shorter than this, in either direction, is a click that slipped. */
const SMALLEST_DRAG = 5;

/** Where a point on the page falls in the shown picture: 0 is its left or top edge, 1 the other. */
export function toPicture(point: Point, shown: Area): Point {
  return { x: (point.x - shown.left) / shown.width, y: (point.y - shown.top) / shown.height };
}

/** Where that is on the page now. The picture may have moved or changed size since. */
export function toPage(point: Point, shown: Area): Point {
  return { x: shown.left + point.x * shown.width, y: shown.top + point.y * shown.height };
}

/** The part of the page between two corners, without what falls outside the shown picture. */
export function between(from: Point, to: Point, shown: Area): Area {
  const inside = (value: number, start: number, length: number) =>
    Math.min(Math.max(value, start), start + length);
  const x = [from.x, to.x].map((value) => inside(value, shown.left, shown.width));
  const y = [from.y, to.y].map((value) => inside(value, shown.top, shown.height));
  const left = Math.min(...x);
  const top = Math.min(...y);
  return { left, top, width: Math.max(...x) - left, height: Math.max(...y) - top };
}

/** The dragged area in the picture's own dots, or nothing if it was only a click. */
export function selected(
  from: Point,
  to: Point,
  shown: Area,
  picture: Pick<Picture, "width" | "height">,
): Area | undefined {
  const drag = between(from, to, shown);
  if (drag.width < SMALLEST_DRAG || drag.height < SMALLEST_DRAG) return undefined;

  // The picture is usually shown smaller than it is. A partly covered dot is kept.
  const across = picture.width / shown.width;
  const down = picture.height / shown.height;
  const left = Math.floor((drag.left - shown.left) * across);
  const top = Math.floor((drag.top - shown.top) * down);
  const right = Math.ceil((drag.left - shown.left + drag.width) * across);
  const bottom = Math.ceil((drag.top - shown.top + drag.height) * down);
  return {
    left,
    top,
    width: Math.min(right, picture.width) - left,
    height: Math.min(bottom, picture.height) - top,
  };
}

/** A new picture with only the dots of this area. */
export function crop(picture: Picture, area: Area): Picture {
  const dots = new Uint8ClampedArray(area.width * area.height * 4);
  for (let row = 0; row < area.height; row++) {
    const start = ((area.top + row) * picture.width + area.left) * 4;
    dots.set(picture.dots.subarray(start, start + area.width * 4), row * area.width * 4);
  }
  return { width: area.width, height: area.height, dots };
}
