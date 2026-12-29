// The app's window. It shows the latest capture, ready to crop, or how to make one.
import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import "./App.css";
import { type Picture, pictureShown, watchCaptures } from "./captures";
import { type Area, type Point, between, crop, selected, toPage, toPicture } from "./crop";

export function App() {
  const [capture, setCapture] = useState<{ number: number; picture: Picture }>();
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    let open = true;
    watchCaptures((news) => {
      if (!open) return;
      if ("picture" in news) {
        const { picture } = news;
        setCapture((last) => ({ number: (last?.number ?? 0) + 1, picture }));
      }
      setProblem("problem" in news ? news.problem : undefined);
    }).catch((error: unknown) => {
      console.error(error);
      if (open) setProblem("Captures cannot reach this window. Restart Laqta.");
    });
    return () => {
      open = false;
    };
  }, []);

  return (
    <main>
      {problem && <p role="alert">{problem}</p>}
      {/* The key starts every capture afresh, without the last one's crop or unfinished drag. */}
      {capture ? <Capture key={capture.number} picture={capture.picture} /> : <Welcome />}
    </main>
  );
}

function Welcome() {
  return (
    <>
      <h1>Laqta</h1>
      <p>Press Alt + Shift + S in any app to capture your screen.</p>
    </>
  );
}

function Capture({ picture }: { picture: Picture }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [part, setPart] = useState<Picture>();
  // The start is a place in the picture, because the picture can move on the page during a drag.
  const [drag, setDrag] = useState<{ from: Point; outline: Area }>();
  const visible = part ?? picture;

  // Runs before the window repaints, so the canvas is never seen empty.
  useLayoutEffect(() => {
    const { width, height, dots } = visible;
    canvas.current?.getContext("2d")?.putImageData(new ImageData(dots, width, height), 0, 0);
  }, [visible]);

  // The picture is on the screen by the second repaint from now.
  useEffect(() => {
    let repaint = requestAnimationFrame(() => {
      repaint = requestAnimationFrame(() => {
        pictureShown().catch(console.error);
      });
    });
    return () => {
      cancelAnimationFrame(repaint);
    };
  }, [picture]);

  useEffect(() => {
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrag(undefined);
    };
    window.addEventListener("keydown", cancel);
    return () => {
      window.removeEventListener("keydown", cancel);
    };
  }, []);

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    // Keeps the drag going when the mouse leaves the picture, or even the window.
    event.currentTarget.setPointerCapture(event.pointerId);
    follow(event, toPicture(spot(event), event.currentTarget.getBoundingClientRect()));
  }

  function follow(event: PointerEvent<HTMLCanvasElement>, from: Point) {
    const shown = event.currentTarget.getBoundingClientRect();
    setDrag({ from, outline: between(toPage(from, shown), spot(event), shown) });
  }

  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (!drag) return;
    const shown = event.currentTarget.getBoundingClientRect();
    const area = selected(toPage(drag.from, shown), spot(event), shown, visible);
    if (area) setPart(crop(visible, area));
    setDrag(undefined);
  }

  return (
    <>
      <div className="bar">
        <span>Drag over the part you want to keep.</span>
        {part && (
          <button
            type="button"
            onClick={() => {
              setPart(undefined);
            }}
          >
            Whole screen
          </button>
        )}
      </div>
      <canvas
        ref={canvas}
        role="img"
        aria-label="Your captured screen"
        width={visible.width}
        height={visible.height}
        onPointerDown={start}
        onPointerMove={(event) => {
          if (drag) follow(event, drag.from);
        }}
        onPointerUp={finish}
        onPointerCancel={() => {
          setDrag(undefined);
        }}
      />
      {drag && <div className="selection" data-testid="selection" style={drag.outline} />}
    </>
  );
}

function spot(event: PointerEvent): Point {
  return { x: event.clientX, y: event.clientY };
}
