// The see-through window over the screen: drag an area, or pick from the small bar.
import { useEffect, useState } from "react";
import "./App.css";
import { type Opening, closePicker, pick, watchPicker } from "./captures";
import type { Area } from "./crop";
import { useDrag } from "./useDrag";

export function Picker() {
  // Rust decides when it is open, because it also closes when the user goes to another program.
  const [{ number, opening }, setLatest] = useState<{ number: number; opening: Opening | null }>({
    number: 0,
    opening: null,
  });

  useEffect(() => {
    let open = true;
    watchPicker((opening) => {
      if (open) setLatest((last) => ({ number: last.number + 1, opening }));
    }).catch(console.error);
    return () => {
      open = false;
    };
  }, []);

  // The key starts every opening afresh, without the last unfinished drag.
  return opening && <Choice key={number} opening={opening} />;
}

function choose(area?: Area) {
  pick(area).catch(console.error);
}

/** The mouse stops on the screen's last dot, so an area that ends there takes that dot too. */
function toEdge(area: Area, { width, height }: Opening): Area {
  return {
    ...area,
    width: area.left + area.width >= width - 1 ? width - area.left : area.width,
    height: area.top + area.height >= height - 1 ? height - area.top : area.height,
  };
}

function close() {
  closePicker().catch(console.error);
}

function Choice({ opening }: { opening: Opening }) {
  const { outline, handlers } = useDrag(opening, (area) => {
    choose(toEdge(area, opening));
  });

  useEffect(() => {
    const leave = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    // Otherwise the right button opens a web browser's menu: Refresh, Save as, Print.
    const noMenu = (event: MouseEvent) => {
      event.preventDefault();
    };
    window.addEventListener("keydown", leave);
    window.addEventListener("contextmenu", noMenu);
    return () => {
      window.removeEventListener("keydown", leave);
      window.removeEventListener("contextmenu", noMenu);
    };
  }, []);

  return (
    <>
      <div className={outline ? "surface" : "surface dim"} data-testid="surface" {...handlers} />
      {outline && <div className="selection" data-testid="selection" style={outline} />}
      {opening.bar && !outline && (
        <div className="tools" role="toolbar" aria-label="What to capture">
          <button type="button" aria-pressed="true" title="Drag over the part you want">
            Area
          </button>
          <button
            type="button"
            onClick={() => {
              choose();
            }}
          >
            Whole screen
          </button>
          <button type="button" aria-label="Close" title="Close (Escape)" onClick={close}>
            ✕
          </button>
        </div>
      )}
    </>
  );
}
