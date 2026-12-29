import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "./App";

test("the window shows the app's name as its heading", () => {
  render(<App />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Laqta");
});

// Keep this after a test that draws something: it proves the page is cleared in between.
test("each test starts with an empty page", () => {
  expect(document.body.textContent).toBe("");
});
