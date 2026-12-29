// What this file is for: how the window's code is served while developing and bundled for release.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  clearScreen: false, // keep Rust errors visible in the terminal
  server: {
    port: 1420, // tauri.conf.json expects this exact port
    strictPort: true,
    watch: { ignored: ["**/src-tauri/**"] },
  },
});
