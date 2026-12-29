// The real Laqta with two screens of different scaling: does the bar cover the right screen, and is the picture right?
import { mkdirSync, readFileSync } from "node:fs";
import { pages, sleep, windows } from "./shared.mjs";
const [exe, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const log = `${out}\\laqta.log`, say = (name, value) => console.log(`${name.padEnd(46)}${typeof value === "string" ? value : JSON.stringify(value)}`);
const win = await windows("");
const compare = (left, top) => `(() => { const c = document.querySelector("canvas"); if (!c) return "NO PICTURE: " + document.querySelector("main").innerText.slice(0, 80);
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let wrong = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const X = Math.floor((x + ${left}) / 100), Y = Math.floor((y + ${top}) / 100), i = (y * c.width + x) * 4; if (d[i] !== 40 + X * 37 % 200 || d[i + 1] !== 40 + Y * 53 % 200 || d[i + 2] !== (X + Y) * 29 % 256) wrong++; }
  return c.width + "x" + c.height + ", wrong dots: " + wrong; })()`;
try {
  say("screens", await win("layout"));
  const all = (await win("screens")).split(";").map((s) => s.split(",").map(Number)), first = all.find(([x, y]) => x === 0 && y === 0), second = all.find((s) => s !== first);
  say("launch", await win("launch", exe, log, `${out}\\data`));
  const { main, picker } = await pages(); await sleep(1500);
  const find = async (title) => (await win.list()).find((w) => w.title.startsWith(title) && (title !== "Laqta" || w.title === "Laqta"));
  const right = (box, [x, y, w, h]) => (box.join() === [x, y, w, h].join() ? "RIGHT" : `WRONG, should be ${[x, y, w, h]}`);
  const look = async (name, screen) => { const b = await find("Laqta: choose"); const page = await picker.ask("[Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio), devicePixelRatio, !!document.querySelector('.tools')]"); say(name, `${b.shown ? "open" : "CLOSED"} at ${b.box}: ${right(b.box, screen)}; page ${page}`); };
  const press = async (keys, wait = 900) => { await win("press", keys); await sleep(wait); };
  const visit = async (name, [x, y, w, h]) => {
    say(`--- ${name}: pattern`, `${await win("pattern", x, y, w, h)}, at ${await win("pattern-at")}`);
    for (const time of ["first", "second"]) { await win("click", x + w - 6, y + 6); await sleep(300); await press("2C"); await look(`PRINT SCREEN, ${time} time`, [x, y, w, h]); await press("1B", 500); }
    await win("click", x + w - 6, y + 6); await sleep(300); await press("2C"); await win("drag", x + 150, y + 201, x + 750, y + 621); await sleep(1800); say("  dragged, should be 600x420", await main.ask(compare(150, 201)));
    const l = await find("Laqta"); say("  Laqta's own window", `at ${l.box}, ${l.front ? "in front" : "NOT in front"}, on this screen: ${l.box[0] + l.box[2] / 2 >= x && l.box[0] + l.box[2] / 2 < x + w}`);
    await win("click", x + w - 6, y + 6); await sleep(300); await press("12,10,53", 1800); say("  ALT+SHIFT+S", await main.ask(compare(0, 0)) + `, the screen is ${w}x${h}`);
    await win("pattern-off");
  };
  await visit("second screen", second); await visit("main screen", first); await visit("second screen again", second);
  // The open bar is moved to the other screen by the keys Windows has for that. The pattern lies under both screens.
  const x0 = Math.min(first[0], second[0]), x1 = Math.max(first[0] + first[2], second[0] + second[2]);
  for (const [from, to] of [[second, first], [first, second]]) {
    say(`--- from ${from} to ${to}: pattern`, `${await win("pattern", x0, 0, x1 - x0, 1080)}, at ${await win("pattern-at")}`);
    await win("click", from[0] + from[2] - 6, from[1] + 6); await sleep(300); await press("2C"); await look("PRINT SCREEN", from);
    await press(to[0] < from[0] ? "5B,10,25" : "5B,10,27", 1500); await look("  after WIN+SHIFT+ARROW", to);
    const b = await find("Laqta: choose"); if (!b.shown) {
      await press("2C"); const now = (await win.list()).find((w) => w.title.startsWith("Laqta: choose")); say("  PRINT SCREEN again", `${now.shown ? "open" : "CLOSED"} at ${now.box}: ${right(now.box, from)}`);
      await win("cursor", to[0] + 200, to[1] + 200); await sleep(200); await press("2C"); await look("  and with the mouse on the other screen", to);
      await win("drag", to[0] + 100, to[1] + 100, to[0] + 500, to[1] + 400); await sleep(1800); say("  dragged there, should be 400x300", await main.ask(compare(to[0] + 100 - x0, to[1] + 100)));
      await win("pattern-off"); continue;
    }
    const [x, y] = b.box; await win("drag", x + 100, y + 100, x + 500, y + 400); await sleep(1800); say("  dragged there, should be 400x300", await main.ask(compare(x + 100 - x0, y + 100))); await win("pattern-off");
  }
  say("page problems", [main.problems, picker.problems]);
} catch (error) { console.log("STOPPED:", error.stack); process.exitCode = 1; }
finally { await win("stop"); win.end(); await sleep(300); try { console.log("--- Laqta's own log\n" + readFileSync(log, "utf8")); } catch {} }
