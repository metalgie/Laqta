// What this file is for: how the window's code is served while developing and bundled for release.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tauri from "./src-tauri/tauri.conf.json";

// Tauri applies the window's safety policy to the released app only. Send the same policy while
// developing, so anything it blocks fails here first. Vite needs two extras to work: its
// live-reload connection, and a small script it writes into the page.
const safetyPolicy =
  tauri.app.security.csp.replace("connect-src", "connect-src 'self'") +
  "; script-src 'self' 'unsafe-inline'";

export default defineConfig({
  plugins: [react()],
  clearScreen: false, // keep Rust errors visible in the terminal
  server: {
    port: 1420, // tauri.conf.json expects this exact port
    strictPort: true,
    headers: {
      "Content-Security-Policy": safetyPolicy,
      "Cache-Control": "no-store", // a stored page would keep the policy it was stored with
    },
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
