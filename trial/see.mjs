// Is the picker really see-through, and how does it look? Uses the one trial build whose picker can appear in pictures.
import { mkdirSync, readFileSync } from "node:fs";
import { pages, sleep, windows } from "./shared.mjs";
const [exe, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const log = `${out}\\laqta.log`, say = (name, value) => console.log(`${name.padEnd(46)}${typeof value === "string" ? value : JSON.stringify(value)}`);
const win = await windows("");
const spots = [[150, 350], [450, 350], [750, 550]];
const pattern = ([x, y]) => { const X = Math.floor(x / 100), Y = Math.floor(y / 100); return [40 + X * 37 % 200, 40 + Y * 53 % 200, (X + Y) * 29 % 256]; };
const read = async (at) => (await win("pixel", ...at)).split(",").map(Number);
const share = async (name, wanted, places) => { for (const at of places) { const real = pattern(at), seen = await read(at), right = real.map((v) => Math.round(v * wanted)); say(`${name} at ${at}`, `${seen}, should be ${right}: ${seen.every((v, i) => Math.abs(v - right[i]) <= 3) ? "RIGHT" : "WRONG"}`); } };
try {
  const [, , W, H] = (await win("screens")).split(";")[0].split(",").map(Number);
  await win("launch", exe, log, `${out}\\data`); const { main, picker } = await pages(); await sleep(1500);
  await win("pattern", 0, 0, W, H); await win("click", W - 4, 4); await sleep(500);
  await share("before", 1, spots);
  for (const round of ["first", "second"]) {
    await win("press", "2C"); await sleep(700); await share(`bar open, ${round} time: 70% of the light`, 0.7, spots); await win("shot", `${out}\\bar-${round}.png`);
    await win("press", "1B"); await sleep(400); await share("closed", 1, spots.slice(0, 1));
  }
  await win("press", "2C"); await sleep(500); await win("hold", 300, 250, 640, 480); await sleep(400);
  await share("dragging, inside: all the light", 1, [[450, 350], [550, 430]]); await share("dragging, outside: 55%", 0.55, [[150, 350], [750, 550]]); await win("shot", `${out}\\dragging.png`);
  await win("release"); await sleep(1500); await win("shot", `${out}\\picture.png`);
  await win("click", W - 4, 4); await sleep(300); await win("press", "12,10,41"); await sleep(700); await share("Alt+Shift+A: 70%", 0.7, spots); await win("shot", `${out}\\area.png`);
  await win("press", "1B"); await sleep(300); await win("press", "2C"); await sleep(600); await win("click", 300, 400, "right"); await sleep(900); await win("shot", `${out}\\right-click.png`); await win("press", "1B"); await win("press", "1B");
  say("page problems", [main.problems, picker.problems]);
} catch (error) { console.log("STOPPED:", error.stack); process.exitCode = 1; }
finally { await win("stop"); win.end(); await sleep(300); try { console.log("--- Laqta's own log\n" + readFileSync(log, "utf8")); } catch {} }
