// Who gets Print Screen: Windows' own tool or Laqta? Before and after switching Windows' own setting off.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { pages, sleep, windows } from "./shared.mjs";
const [exe, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const log = `${out}\\laqta.log`, say = (name, value) => console.log(`${name.padEnd(58)}${typeof value === "string" ? value : JSON.stringify(value)}`);
const run = (file, ...words) => { try { return execFileSync(file, words, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim().replace(/\s+/g, " "); } catch (error) { return `failed: ${String(error.stderr).trim().slice(0, 90)}`; } };
const KEY = "HKCU\\Control Panel\\Keyboard", NAME = "PrintScreenKeyForSnippingEnabled";
let win = await windows("");
try {
  const [, , W, H] = (await win("screens")).split(";")[0].split(",").map(Number);
  say("Windows", run("powershell", "-NoProfile", "-c", "$v = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'; $v.ProductName + ' ' + $v.DisplayVersion + ' build ' + $v.CurrentBuild + '.' + $v.UBR"));
  say("the setting, as it comes", run("reg", "query", KEY, "/v", NAME));
  await win("launch", exe, log, `${out}\\data`); await pages(); await sleep(1500); await win("pattern", 0, 0, W, H);
  const bar = async () => ((await win.list()).find((w) => w.title.startsWith("Laqta: choose")).shown ? "LAQTA'S BAR IS OPEN" : "Laqta's bar is closed");
  const press = async (name, keys = "2C") => { await win("click", W - 4, 4); await sleep(400); await win("press", keys); await sleep(1800); say(name, `${await bar()}, in front: ${await win("front")}`); await win("press", "1B"); await sleep(700); };
  await press("1. Print Screen, as it comes"); await press("2. once more");
  await press("   Alt + Print Screen, which is Windows' own", "12,2C");
  const laqta = (await win.list()).find((w) => w.title === "Laqta");
  await win("click", laqta.box[0] + 200, laqta.box[1] + 14); await win("show", laqta.handle, 5); await win("press", "12,10,53"); await sleep(1500); say("   Laqta's own window in front?", await win("front")); await win("press", "2C"); await sleep(1800); say("3. Print Screen while Laqta's own window is in front", `${await bar()}, in front: ${await win("front")}`); await win("press", "1B"); await sleep(700);
  say("   the setting is switched off", run("reg", "add", KEY, "/v", NAME, "/t", "REG_DWORD", "/d", "0", "/f"));
  await press("4. straight after, nothing restarted"); await press("5. once more");
  if ((await bar()) && process.argv[4] !== "short") {
    run("powershell", "-NoProfile", "-c", "Stop-Process -Name explorer -Force; Start-Sleep 5; if (-not (Get-Process explorer -ErrorAction SilentlyContinue)) { Start-Process explorer }"); await sleep(4000);
    await press("6. after Windows' desktop was restarted"); await press("7. once more");
  }
  say("   the setting is switched on again", run("reg", "add", KEY, "/v", NAME, "/t", "REG_DWORD", "/d", "1", "/f")); await press("8. straight after"); await press("9. once more");
} catch (error) { console.log("STOPPED:", error.stack); process.exitCode = 1; }
finally { await win("stop"); win.end(); await sleep(300); try { console.log("--- Laqta's own log\n" + readFileSync(log, "utf8")); } catch {} }
