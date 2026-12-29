// The app's window. It shows the latest capture, or how to make one.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./App.css";
import { type Picture, pictureShown, watchCaptures } from "./captures";

export function App() {
  const [picture, setPicture] = useState<Picture>();
  const [problem, setProblem] = useState<string>();

  useEffect(() => {
    let open = true;
    watchCaptures((news) => {
      if (!open) return;
      if ("picture" in news) setPicture(news.picture);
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
      {picture ? <Capture picture={picture} /> : <Welcome />}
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

  // Runs before the window repaints, so the canvas is never seen empty.
  useLayoutEffect(() => {
    const { width, height, dots } = picture;
    canvas.current?.getContext("2d")?.putImageData(new ImageData(dots, width, height), 0, 0);

    // The picture is on the screen by the second repaint from now.
    let repaint = requestAnimationFrame(() => {
      repaint = requestAnimationFrame(() => {
        pictureShown().catch(console.error);
      });
    });
    return () => {
      cancelAnimationFrame(repaint);
    };
  }, [picture]);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="Your captured screen"
      width={picture.width}
      height={picture.height}
    />
  );
}
