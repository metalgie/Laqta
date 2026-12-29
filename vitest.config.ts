// What this file is for: how the window's tests run, inside a pretend browser (jsdom).
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true, // Testing Library needs this to clear the page after each test
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
