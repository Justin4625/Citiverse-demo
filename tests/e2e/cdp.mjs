// Drives headless Chrome over the DevTools protocol (WebSocket is built into Node 22+), for the
// demo's end-to-end tests. Serve the repo first: `python3 -m http.server 8100`.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SHOTS = fileURLToPath(new URL('./shots/', import.meta.url));
export const BASE = process.env.BASE ?? 'http://localhost:8100/';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let nextPort = 9400 + Math.floor(Math.random() * 400);

// Opens a page. `block`: URL substrings whose requests fail (e.g. the router); `hang`: URL
// substrings whose requests never answer (a router on weak wifi).
// `init`: JS run in the page before any of its own scripts.
export async function open({ width = 390, height = Number(process.env.HEIGHT ?? 844), url = BASE, block = [], hang = [], init = '' } = {}) {
  const port = nextPort++;
  const profile = `/tmp/citiverse-demo-e2e-${port}`;
  rmSync(profile, { recursive: true, force: true });
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, `--user-data-dir=${profile}`, '--use-gl=angle', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
  let tabs;
  for (let i = 0; i < 50 && !tabs; i++) {
    await sleep(200);
    try {
      tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    } catch {}
  }
  const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  const requests = [];
  const errors = [];
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const i = ++id;
      pending.set(i, resolve);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url);
    if (d.method === 'Fetch.requestPaused') {
      if (hang.some((h) => d.params.request.url.includes(h))) return;
      const blocked = block.some((b) => d.params.request.url.includes(b));
      send(blocked ? 'Fetch.failRequest' : 'Fetch.continueRequest', blocked ? { requestId: d.params.requestId, errorReason: 'InternetDisconnected' } : { requestId: d.params.requestId });
    }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  // Requests the service worker makes are not paused for the page, so skip the worker here.
  if (block.length || hang.length) await send('Network.setBypassServiceWorker', { bypass: true });
  if (block.length || hang.length) await send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  if (init) await send('Page.addScriptToEvaluateOnNewDocument', { source: init });
  await send('Page.navigate', { url });
  await sleep(1500);

  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'evaluate failed');
    return r.result?.result?.value;
  };
  return {
    send,
    ev,
    requests,
    errors,
    sleep,
    async shot(name) {
      mkdirSync(SHOTS, { recursive: true });
      const r = await send('Page.captureScreenshot');
      writeFileSync(`${SHOTS}${name}-${width}x${height}.png`, Buffer.from(r.result.data, 'base64'));
    },
    // Clicks the element's centre with real input events, so capture-phase listeners see it.
    async tap(selector) {
      const box = await ev(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      if (!box) throw new Error(`tap: ${selector} not found`);
      await this.tapAt(box.x, box.y);
    },
    async tapAt(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    },
    async reload() {
      await send('Page.reload');
      await sleep(1500);
    },
    async waitFor(expression, ms = 10000) {
      const until = Date.now() + ms;
      while (Date.now() < until) {
        if (await ev(expression)) return true;
        await sleep(150);
      }
      throw new Error(`waitFor timed out: ${expression}`);
    },
    close() {
      ws.close();
      chrome.kill();
    },
  };
}

// Tiny assertion helper: collects failures, exits 1 at the end when any failed.
export function checker(name) {
  const failed = [];
  return {
    ok(cond, msg) {
      if (!cond) failed.push(msg);
      console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`);
    },
    done() {
      console.log(failed.length ? `${name}: ${failed.length} failed` : `${name}: all passed`);
      process.exitCode = failed.length ? 1 : 0;
    },
  };
}
