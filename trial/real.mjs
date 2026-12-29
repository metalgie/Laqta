// The real Laqta on a real desktop at GitHub: real keys, a real mouse, and pictures compared dot by dot.
import { mkdirSync, readFileSync } from "node:fs";
import { pages, sleep, windows } from "./shared.mjs";
const [exe, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const log = `${out}\\laqta.log`;
const PRINT = "2C", ESCAPE = "1B", AREA = "12,10,41", WHOLE = "12,10,53";
const say = (name, value) => console.log(`${name.padEnd(46)}${typeof value === "string" ? value : JSON.stringify(value)}`);
const win = await windows("");
const state = `({ size: [innerWidth, innerHeight], bar: !!document.querySelector(".tools"), surface: !!document.querySelector(".surface"), keys: document.hasFocus() })`;
/** Compares Laqta's picture with the pattern that was on the screen from this corner. */
const compare = (left, top) => `(() => { const c = document.querySelector("canvas"); if (!c) return "NO PICTURE: " + document.querySelector("main").innerText.slice(0, 80);
  const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let wrong = 0, box = [1e9, 1e9, 0, 0];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const X = Math.floor((x + ${left}) / 100), Y = Math.floor((y + ${top}) / 100), i = (y * c.width + x) * 4;
    if (d[i] !== 40 + X * 37 % 200 || d[i + 1] !== 40 + Y * 53 % 200 || d[i + 2] !== (X + Y) * 29 % 256) { wrong++; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; } }
  return c.width + "x" + c.height + ", wrong dots: " + wrong + (wrong ? " within " + box : ""); })()`;
try {
  const [, , W, H] = (await win("screens")).split(";")[0].split(",").map(Number);
  say("screen", `${W}x${H}`); say("launch", await win("launch", exe, log, `${out}\\data`));
  const asked = Date.now();
  const { main, picker } = await pages().catch(async (error) => { say("windows", await win("windows")); say("Laqta", await win("ended", 100)); throw error; });
  say("pages answered after", `${Date.now() - asked} ms`); await sleep(1500);
  const bar = async () => (await win.list()).find((w) => w.title.startsWith("Laqta: choose"));
  const look = async (name) => { const b = await bar(); say(name, `${b.shown ? "OPEN  " : "closed"} at ${b.box}, in front: ${await win("front")}, page ${JSON.stringify(await picker.ask(state))}`); };
  const press = async (keys, wait = 700) => { await win("press", keys); await sleep(wait); };
  const pattern = async () => { await win("click", W - 4, 4); await sleep(500); };
  say("windows", (await win.list()).filter((w) => w.title.startsWith("Laqta")).map((w) => `${w.title}: ${w.shown ? "shown" : "hidden"} ${w.box}`));
  await win("pattern", 0, 0, W, H); await pattern(); say("pattern clicked", `in front: ${await win("front")}; order: ${await win("order")}`);

  for (const round of [1, 2]) {
    await press(PRINT); await look(`${round}. PRINT SCREEN`);
    await press(ESCAPE); await look("   Escape"); say("   order", await win("order")); await pattern();
  }
  await press(PRINT); await win("drag", 100, 150, 500, 450); await sleep(1500); await look("3. PRINT SCREEN and drag"); say("   picture", await main.ask(compare(100, 150)));
  await pattern(); await press(AREA); await look("4. ALT+SHIFT+A"); await win("drag", 610, 520, 210, 120); await sleep(1500); say("   dragged backwards, picture", await main.ask(compare(210, 120)));
  await pattern(); await press(PRINT); const spot = await picker.ask(`(() => { const b = document.querySelectorAll(".tools button")[1].getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()`);
  await win("click", Math.round(spot[0]), Math.round(spot[1])); await sleep(1500); await look("5. PRINT SCREEN, Whole screen clicked"); say("   picture", await main.ask(compare(0, 0)));
  await pattern(); await press(PRINT); await press(WHOLE, 1500); await look("6. ALT+SHIFT+S while the bar is open"); say("   picture", await main.ask(compare(0, 0)));
  await pattern(); await press(WHOLE, 1500); say("7. ALT+SHIFT+S alone, picture", await main.ask(compare(0, 0)));
  await pattern(); await press(PRINT); await win("drag", 300, 300, W - 1, H - 1); await sleep(1500); say("8. dragged into the last corner, picture", await main.ask(compare(300, 300)) + `, all of it would be ${W - 300}x${H - 300}`);
  await pattern(); await press(PRINT); await press("12,09"); await look("9. ALT+TAB while open"); await press(ESCAPE); await pattern();
  await press(PRINT); await press("5B,4D", 1200); await look("10. WIN+M while open"); await press(PRINT, 1000); await look("    PRINT SCREEN again"); await press(ESCAPE); await press("5B,10,4D", 1000); await pattern();
  await press(PRINT); await press("5B,44", 1200); await look("11. WIN+D while open"); await press(PRINT, 1000); await look("    PRINT SCREEN again"); await press(ESCAPE); await press("5B,44", 1000); await pattern();
  // Whatever Windows does to the open bar's window, it closes, and the next press opens it over the whole screen again.
  for (const [name, keys] of [["UP", "5B,26"], ["LEFT", "5B,25"], ["RIGHT", "5B,27"], ["DOWN", "5B,28"], ["SHIFT+UP", "5B,10,26"]]) {
    await press(PRINT); await press(keys, 1000); await look(`12. WIN+${name} while open`); await press(ESCAPE); await press(ESCAPE); await pattern();
    await press(PRINT); await look("    PRINT SCREEN again"); await win("drag", 100, 150, 500, 450); await sleep(1300); say("    drag, picture", await main.ask(compare(100, 150))); await pattern();
  }
  await press(PRINT); await win("click", 300, 400, "right"); await sleep(700); await look("13. right-click while open"); await press(ESCAPE); await press(ESCAPE); await pattern();
  await press(PRINT); await press("12,73", 1000); await look("14. ALT+F4 while open"); await pattern();
  await press(WHOLE, 60); await press(PRINT, 1500); await look("15. PRINT SCREEN right after ALT+SHIFT+S"); await press(ESCAPE); await pattern();
  // A person holds the keys for a moment, so letting go of Alt reaches the window that just came up.
  const held = async (keys, wait = 900) => { await win("press", keys, 400); await sleep(wait); };
  for (const round of ["first", "second"]) { await held(AREA); await look(`18. ALT+SHIFT+A held, ${round} time`); await press(ESCAPE); await look("    one Escape"); await press(ESCAPE); await pattern(); }
  await held(PRINT); await look("    PRINT SCREEN held"); await press(ESCAPE); await look("    one Escape"); await press(ESCAPE); await pattern();
  await held(AREA); await win("drag", 100, 150, 500, 450); await sleep(1500); say("    ALT+SHIFT+A held, then drag, picture", await main.ask(compare(100, 150))); await pattern();
  const mainWindow = (await win.list()).find((w) => w.title === "Laqta").handle;
  await win("show", mainWindow, 6); await sleep(700); await pattern(); await press(PRINT); await press(ESCAPE); say("16. Laqta minimised, bar, Escape", `in front: ${await win("front")}`);
  await press(PRINT); await win("drag", 100, 150, 500, 450); await sleep(1800); say("    bar and drag", `in front: ${await win("front")}, picture ${await main.ask(compare(100, 150))}`);
  for (const when of ["open", "closed"]) {
    await pattern(); if (when === "open") await press(PRINT);
    await win("show", (await bar()).handle, 6); await sleep(900); await look(`19. another program minimises the bar while ${when}`); await pattern();
    for (const time of ["first", "second"]) { await press(PRINT, 1000); await look(`    PRINT SCREEN, ${time} time`); await press(ESCAPE); await pattern(); }
    await press(PRINT, 1000); await win("drag", 100, 150, 450, 400); await sleep(1500); say("    drag, picture, should be 350x250", await main.ask(compare(100, 150)));
  }
  say("page problems", [main.problems, picker.problems]);
  await win("close", mainWindow); say("17. Laqta's window closed", await win("ended", 5000));
} catch (error) { console.log("STOPPED:", error.stack); process.exitCode = 1; }
finally { await win("stop"); win.end(); await sleep(300); try { console.log("--- Laqta's own log\n" + readFileSync(log, "utf8")); } catch {} }
