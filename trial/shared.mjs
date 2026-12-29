// Drives the real Laqta: Windows calls through win.ps1, and its two pages through the debugging port.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function windows(hidden) {
  const script = fileURLToPath(new URL("win.ps1", import.meta.url));
  const helper = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, ...(hidden ? [hidden] : [])], { stdio: ["pipe", "pipe", "inherit"] });
  const waiting = [];
  createInterface({ input: helper.stdout }).on("line", (line) => waiting.shift()?.(line));
  const next = () => new Promise((r) => waiting.push(r));
  const first = await next();
  if (first !== "ready") throw new Error(first);
  const call = (...words) => { const answer = next(); helper.stdin.write(words.join("|") + "\n"); return answer; };
  call.end = () => helper.stdin.end();
  call.list = async () => (await call("windows")).split(";").filter(Boolean).map((w) => { const [handle, title, kind, shown, x, y, width, height, affinity, front] = w.split(","); return { handle, title, kind, shown: shown === "shown", box: [x, y, width, height].map(Number), affinity: Number(affinity), front: front === "front" }; });
  return call;
}
export async function pages() {
  let seen = "no answer from the page port"; const end = Date.now() + 60_000;
  while (Date.now() < end) {
    try {
      const all = await (await fetch("http://127.0.0.1:9333/json")).json(); seen = JSON.stringify(all.map((t) => [t.type, t.url]));
      const list = all.filter((t) => t.type === "page" && t.url.includes("localhost"));
      if (list.length === 2) return { main: await connect(list.find((t) => !t.url.includes("#picker"))), picker: await connect(list.find((t) => t.url.includes("#picker"))) };
    } catch (error) { seen += ` (${error.cause?.code ?? error.message})`.slice(0, 60); seen = seen.slice(-300); }
    await sleep(250);
  }
  throw new Error(`Laqta's two pages did not appear: ${seen}`);
}
async function connect(target) {
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (socket.onopen = r));
  let id = 0; const waiting = new Map(); const problems = [];
  socket.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (waiting.has(d.id)) { waiting.get(d.id)(d.result ?? d.error); waiting.delete(d.id); }
    else if (d.method === "Runtime.exceptionThrown") problems.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    else if (d.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(d.params.type)) problems.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
    else if (d.method === "Log.entryAdded" && d.params.entry.level === "error") problems.push(d.params.entry.text);
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); socket.send(JSON.stringify({ id, method, params })); });
  await send("Runtime.enable"); await send("Log.enable");
  const ask = async (expression) => { const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); return r.exceptionDetails ? `threw: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}` : r.result?.value; };
  return { url: target.url, send, ask, problems };
}
export const key = { print: ["hotkey", 117, 0x2c0000], area: ["hotkey", 33619987, 0x410005], whole: ["hotkey", 33620005, 0x530005] };
