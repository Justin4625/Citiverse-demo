// Weak wifi at the symposium: after one visit the demo opens without the server. This test runs its
// own server, loads the demo once, stops the server and reloads: the splash, Start, the notice and
// a recorded line must still work (the 3D map itself needs internet, by design).
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, checker, sleep } from './cdp.mjs';

const t = checker('offline');
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let port = 8190 + Math.floor(Math.random() * 5);

for (const [width, height] of [[390, 844], [390, 667]]) {
  const BASE = `http://localhost:${++port}/`;
  const server = spawn('python3', ['-m', 'http.server', String(port)], { cwd: ROOT, stdio: 'ignore' });
  await sleep(800);
  const page = await open({ width, height, url: `${BASE}?e2e` });
  await page.ev('localStorage.clear()');
  await page.waitFor(`navigator.serviceWorker.ready.then(() => true)`, 10000);
  // Let the install (precache) finish.
  // The precache is done when every recorded line and every demo module is in it.
  const precached = `(async () => {
    const keys = await caches.keys();
    if (!keys.length) return false;
    const c = await caches.open(keys[0]);
    const files = Object.values(await (await fetch('audio/voices.json')).json()).map((f) => 'audio/' + f);
    files.push('js/demo/demo.js', 'js/demo/flow.js', 'js/demo/locks.js', 'js/demo/texts.js', 'audio/voices.json');
    for (const f of files) if (!(await c.match(f))) return false;
    return true;
  })()`;
  await page.waitFor(precached, 30000).catch(() => {});
  t.ok(await page.ev(precached), `${height}: the first visit caches every demo file and recording`);
  await page.reload();
  await page.waitFor(`!!navigator.serviceWorker.controller`, 6000);
  server.kill();
  await sleep(500);
  await page.reload();
  await page.waitFor(`!!document.querySelector('#splashStart') && !document.querySelector('#splash').hidden`, 8000);
  t.ok(true, `${height}: offline the splash renders`);
  await page.tap('#splashStart');
  await page.waitFor(`!!document.querySelector('.demo-talk .demo-talk__line .tts')`, 8000);
  t.ok(true, `${height}: offline Start opens the demo notice`);
  await page.tap('.demo-talk .demo-talk__line .tts');
  await page.waitFor(`import('./js/tts.js').then((m) => m.recording().ready >= 2)`, 8000).catch(() => {});
  const rec = await page.ev(`import('./js/tts.js').then((m) => m.recording())`);
  t.ok(rec.ready >= 2 && /audio\/.+\.mp3$/.test(rec.src), `${height}: offline a recorded line plays (${JSON.stringify(rec)})`);
  await page.shot('offline');
  t.ok(page.errors.length === 0, `${height}: no page errors ${JSON.stringify(page.errors)}`);
  page.close();
}
t.done();
