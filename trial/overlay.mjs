// Writes the trial build's one extra setting: a port through which the trial can look inside Laqta's two pages.
import { readFileSync, writeFileSync } from "node:fs";
const { app } = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
const additionalBrowserArgs = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --remote-debugging-port=9333";
writeFileSync("trial/overlay.json", JSON.stringify({ app: { windows: app.windows.map((w) => ({ ...w, additionalBrowserArgs })) } }));
