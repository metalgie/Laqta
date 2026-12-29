// Does Laqta's own window open on the captured screen, fit there, and stay put when it is there already?
import { mkdirSync, readFileSync } from "node:fs";
import { pages, sleep, windows } from "./shared.mjs";
const [exe, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const log = `${out}\\follow.log`, say = (name, value) => console.log(`${name.padEnd(46)}${typeof value === "string" ? value : JSON.stringify(value)}`);
const win = await windows("");
try {
  say("follow", await win("layout"));
  const all = (await win("screens")).split(";").map((s) => s.split(",").map(Number)), first = all.find(([x, y]) => x === 0 && y === 0), second = all.find((s) => s !== first);
  say("launch", await win("launch", exe, log, `${out}\\follow-data`));
  const { main, picker } = await pages(); await sleep(1500);
  const laqta = async () => (await win.list()).find((w) => w.title === "Laqta");
  const capture = async ([x, y]) => { await win("cursor", x + 30, y + 30); await sleep(150); await win("press", "12,10,53"); await sleep(1300); };
  const look = async (name, [x, y, w, h], filled) => {
    const l = await laqta(), [a, b, c, d] = l.box, edge = filled ? 12 : 0;
    const inside = a >= x - edge && b >= y - edge && a + c <= x + w + edge && b + d <= y + h + edge, covers = c >= w && d >= h - 100;
    const page = await main.ask("[innerWidth, innerHeight, devicePixelRatio, !!document.querySelector('canvas')].join()");
    say(name, `at ${l.box}, page ${page}: ${inside && l.front && covers === !!filled ? "RIGHT" : `WRONG (inside ${inside}, in front ${l.front}, fills the screen ${covers})`}`);
    return l;
  };
  say("as it starts", (await laqta()).box.join());
  for (const round of [1, 2]) for (const [name, from, to] of [["main to second", first, second], ["second to main", second, first]]) {
    say(`--- round ${round}, ${name}`, `${from} to ${to}`);
    await capture(from); await look("normal, on the first of the two", from);
    await capture(to); let l = await look("normal, captured the other", to);
    await win("drag", l.box[0] + 200, l.box[1] + 15, l.box[0] + 230, l.box[1] + 45); await sleep(400);
    const put = (await laqta()).box; await capture(to); const stayed = (await laqta()).box;
    say("moved by hand, captured there again", `${l.box} dragged to ${put}, then ${stayed}: ${put.join() === stayed.join() && put.join() !== l.box.join() ? "RIGHT" : "WRONG"}`);
    await capture(from); l = await laqta(); await win("show", l.handle, 6); await sleep(600);
    await capture(to); await look("minimised, captured the other", to);
    await capture(from); l = await laqta(); await win("show", l.handle, 3); await sleep(700); await look("filling the first", from, true);
    await capture(to); l = await look("filling, captured the other", to, true);
    await win("show", l.handle, 6); await sleep(600); await capture(from); l = await look("filling and minimised, captured the first", from, true);
    await win("show", l.handle, 9); await sleep(700); await look("made normal again", from);
  }
  // Laqta's window lies over the pattern: is it left out of every picture, also right after the last one?
  const compare = (left, top) => `(() => { const c = document.querySelector("canvas"); if (!c) return "NO PICTURE";
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let wrong = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const X = Math.floor((x + ${left}) / 100), Y = Math.floor((y + ${top}) / 100), i = (y * c.width + x) * 4; if (d[i] !== 40 + X * 37 % 200 || d[i + 1] !== 40 + Y * 53 % 200 || d[i + 2] !== (X + Y) * 29 % 256) wrong++; }
    return c.width + "x" + c.height + ", wrong dots: " + wrong; })()`;
  for (const [name, [x, y, w, h]] of [["main", first], ["second", second]]) {
    say(`--- Laqta over the pattern, ${name} screen`, await win("pattern", x, y, w, h)); await win("click", x + w - 6, y + 6); await sleep(400);
    const seen = [];
    for (let i = 0; i < 12; i++) { await capture([x, y]); seen.push(await main.ask(compare(0, 0))); }
    const l = await laqta(); say("12 whole pictures in a row", [...new Set(seen)].join(" | ")); say("  Laqta's window", `${l.box}, in front ${l.front}, hidden from other programs ${l.affinity !== 0}`);
    await win("cursor", x + 60, y + 60); await win("press", "2C"); await sleep(900); await win("drag", x + 150, y + 201, x + 750, y + 621); await sleep(1500); say("dragged across Laqta, should be 600x420", await main.ask(compare(150, 201)));
    await win("pattern-off");
  }
  say("page problems", [main.problems, picker.problems]);
} catch (error) { console.log("STOPPED:", error.stack); process.exitCode = 1; }
finally { await win("stop"); win.end(); await sleep(300); try { console.log("--- Laqta's own log\n" + readFileSync(log, "utf8")); } catch {} }
