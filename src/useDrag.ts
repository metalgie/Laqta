// What this file is for: dragging out an area with the mouse, in the editor and over the screen.
import { type PointerEvent, useEffect, useState } from "react";
import { type Area, type Point, between, selected, toPage, toPicture } from "./crop";

/**
 * Put `handlers` on what shows the picture or screen. `size` is its real size in dots. `onSelect` gets
 * the dragged area in those dots; a plain click and a cancelled drag (Escape) select nothing.
 */
export function useDrag(size: { width: number; height: number }, onSelect: (area: Area) => void) {
  // The start is a place in the picture, because the picture can move on the page during a drag.
  const [drag, setDrag] = useState<{ from: Point; outline: Area }>();

  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrag(undefined);
    };
    window.addEventListener("keydown", cancel);
    return () => {
      window.removeEventListener("keydown", cancel);
    };
  }, []);

  function follow(event: PointerEvent<HTMLElement>, from: Point) {
    const shown = event.currentTarget.getBoundingClientRect();
    setDrag({ from, outline: between(toPage(from, shown), spot(event), shown) });
  }

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      // Keeps the drag going when the mouse leaves the picture, or even the window.
      event.currentTarget.setPointerCapture(event.pointerId);
      follow(event, toPicture(spot(event), event.currentTarget.getBoundingClientRect()));
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (drag) follow(event, drag.from);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (!drag) return;
      const shown = event.currentTarget.getBoundingClientRect();
      const area = selected(toPage(drag.from, shown), spot(event), shown, size);
      setDrag(undefined);
      if (area) onSelect(area);
    },
    onPointerCancel() {
      setDrag(undefined);
    },
  };

  /** Where the area is on the page while dragging. */
  return { outline: drag?.outline, handlers };
}

function spot(event: PointerEvent): Point {
  return { x: event.clientX, y: event.clientY };
}
