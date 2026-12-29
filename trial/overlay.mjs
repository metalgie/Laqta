// Writes the trial build's extra settings: a port through which the trial can look inside Laqta's two pages.
// "seen" also lets the picker appear in pictures of the screen, only so the trial can check how it looks.
import { readFileSync, writeFileSync } from "node:fs";
const { app } = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
const additionalBrowserArgs = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --remote-debugging-port=9333";
const seen = process.argv[2] === "seen" ? { contentProtected: false } : {};
writeFileSync("trial/overlay.json", JSON.stringify({ app: { windows: app.windows.map((w) => ({ ...w, additionalBrowserArgs, ...seen })) } }));
