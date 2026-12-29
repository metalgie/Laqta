// Sets the pretend second screen: its place, its size and how much Windows enlarges it.
import { sleep, windows } from "./shared.mjs";
const [side, percent] = process.argv.slice(2);
let win = await windows("");
console.log("before :", await win("layout"));
const mainWidth = Number((await win("screens")).split(";").find((s) => s.startsWith("0,0,")).split(",")[2]);
console.log("place  :", await win("place", side === "left" ? -1920 : mainWidth, 0, 1920, 1080)); win.end(); await sleep(2500);
win = await windows(""); console.log("scaling:", await win("scale", percent)); win.end(); await sleep(2500);
win = await windows(""); console.log("after  :", await win("layout")); win.end();
