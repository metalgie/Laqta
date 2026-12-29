// The app's window. It shows the latest capture, ready to crop, or how to make one.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./App.css";
import { type Picture, pictureShown, watchCaptures } from "./captures";
import { crop } from "./crop";
import { useDrag } from "./useDrag";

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
      <p>Capture your screen from any app:</p>
      <ul>
        <li>
          <kbd>Print Screen</kbd> lets you choose: an area or the whole screen
        </li>
        <li>
          <kbd>Alt + Shift + A</kbd> goes straight to dragging an area
        </li>
        <li>
          <kbd>Alt + Shift + S</kbd> takes the whole screen at once
        </li>
      </ul>
      <p>
        If Windows opens its own tool on Print Screen, search for &quot;print screen&quot; in
        Windows&apos; Settings, switch off &quot;Use the Print screen key to open screen
        capture&quot;, and start Laqta again.
      </p>
    </>
  );
}

function Capture({ picture }: { picture: Picture }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [part, setPart] = useState<Picture>();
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

  const { outline, handlers } = useDrag(visible, (area) => {
    setPart(crop(visible, area));
  });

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
            Whole picture
          </button>
        )}
      </div>
      <canvas
        ref={canvas}
        role="img"
        aria-label="Your captured screen"
        width={visible.width}
        height={visible.height}
        {...handlers}
      />
      {outline && <div className="selection" data-testid="selection" style={outline} />}
    </>
  );
}
