// Things a crowd of kids on weak wifi will do: double-tap Start, close a stop and tap it again at
// once, walk while the router hangs, and play recordings from the cache (the audio element asks
// for byte ranges).
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('robust');
const centre = (sel) => `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`;

// 1. A double tap on Start opens one notice.
{
  const page = await open({ url: `${BASE}?e2e` });
  await page.ev('localStorage.clear()');
  await page.reload();
  const p = await page.ev(centre('#splashStart'));
  await page.tapAt(p.x, p.y);
  await sleep(120);
  await page.tapAt(p.x, p.y);
  await page.waitFor(`!!document.querySelector('.demo-talk .coach__ok')`, 6000);
  await sleep(1200);
  t.ok((await page.ev(`document.querySelectorAll('.demo-talk').length`)) === 1, `double Start opens one notice (${await page.ev(`document.querySelectorAll('.demo-talk').length`)})`);
  page.close();
}

// 2. Close a stop and tap it again within 0.4 s: the stop opens and its buttons can be tapped.
{
  const page = await open({ url: `${BASE}?e2e` });
  await page.ev('localStorage.clear()');
  await page.reload();
  await page.waitFor(`!!document.querySelector('#splashStart')`, 8000);
  await page.tap('#splashStart');
  await sleep(1200);
  await page.ev(`document.querySelectorAll('.demo-talk').forEach((d) => d.remove())`);
  await page.ev(`window.__demo.setStep('stop1'); window.__demo.run()`);
  await page.waitFor(`!!document.querySelector('.demo-hotspot')`, 8000);
  await sleep(800);
  await page.tap('.demo-hotspot');
  await page.waitFor(`!document.querySelector('#stopPanel').hidden && !!document.querySelector('#stopPanel [data-close]')`, 6000);
  await sleep(900);
  await page.tap('#stopPanel [data-close]');
  await sleep(400);
  await page.waitFor(`!!document.querySelector('.demo-hotspot')`, 3000).catch(() => {});
  await page.tap('.demo-hotspot');
  await sleep(3000);
  const hit = await page.ev(`(() => { const b = document.querySelector('#stopPanel:not([hidden]) [data-go="help"]'); if (!b) return 'no help button'; const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.contains(el) ? 'ok' : el.className; })()`);
  t.ok(hit === 'ok', `quick retap after closing: the stop's buttons can be tapped (${hit})`);
  t.ok(page.errors.length === 0, `quick retap: no page errors ${JSON.stringify(page.errors)}`);
  page.close();
}

// 3. The router hangs: the walk still arrives at stop 2.
{
  const page = await open({ url: `${BASE}?e2e`, hang: ['routing.openstreetmap.de'] });
  await page.ev('localStorage.clear()');
  await page.reload();
  await page.waitFor(`!!document.querySelector('#splashStart')`, 8000);
  await page.tap('#splashStart');
  await sleep(1200);
  await page.ev(`document.querySelectorAll('.demo-talk').forEach((d) => d.remove())`);
  await page.ev(`window.__demo.setStep('route'); window.__demo.run()`);
  const next = await page.ev('window.__demo.state().nextId');
  await page.waitFor(`!!document.querySelector('#book [data-route="${next}"]')`, 6000);
  await sleep(1500);
  await page.tap(`#book [data-route="${next}"]`);
  await page.waitFor(`window.__demo.state().step === 'walk'`, 6000);
  const arrived = await page.waitFor(`window.__demo.state().step === 'stop2'`, 35000).catch(() => false);
  t.ok(arrived, 'hanging router: the walk still arrives at stop 2');
  page.close();
}

// 4. A cached recording answers a byte-range request with that range (206), as Safari wants.
{
  const page = await open({ url: `${BASE}?e2e` });
  await page.waitFor(`navigator.serviceWorker.ready.then(() => true)`, 10000);
  await page.reload();
  await page.waitFor(`!!navigator.serviceWorker.controller`, 6000);
  const file = await page.ev(`fetch('audio/voices.json').then((r) => r.json()).then((m) => Object.values(m)[0])`);
  await page.waitFor(`caches.keys().then(async (k) => k.length && !!(await (await caches.open(k[0])).match('audio/${file}')))`, 30000);
  const r = await page.ev(`fetch('audio/${file}', { headers: { Range: 'bytes=0-99' } }).then(async (res) => ({ status: res.status, len: (await res.arrayBuffer()).byteLength, range: res.headers.get('content-range') }))`);
  t.ok(r.status === 206 && r.len === 100 && /^bytes 0-99\/\d+$/.test(r.range ?? ''), `cached mp3 answers a range request with 206 (${JSON.stringify(r)})`);
  page.close();
}
// 5. Tapping your own stops before their step: a fitting line, never "play it in the real game".
{
  const page = await open({ url: `${BASE}?e2e` });
  await page.ev('localStorage.clear()');
  await page.reload();
  await page.waitFor(`!!document.querySelector('#splashStart')`, 8000);
  await page.tap('#splashStart');
  await sleep(1200);
  await page.ev(`document.querySelectorAll('.demo-talk').forEach((d) => d.remove())`);
  const say = async (step, which) => {
    await page.ev(`window.__demo.setStep('${step}'); window.__demo.run()`);
    await sleep(300);
    await page.ev(`window.__demo.tapStop(window.__demo.state().${which})`);
    await sleep(300);
    return page.ev(`document.querySelector('#status').hidden ? '' : document.querySelector('#status').textContent`);
  };
  for (const [step, which] of [['rotate', 'spawnId'], ['zoomIn', 'nextId'], ['go', 'nextId']]) {
    const text = await say(step, which);
    t.ok(text && !text.includes('echte game'), `tap on own stop (${which}) at ${step}: "${text}"`);
  }
  const other = await page.ev(`(() => { const s = window.__demo.state(); return ['centraal', 'markthal', 'euromast'].find((id) => id !== s.spawnId && id !== s.nextId); })()`);
  await page.ev(`window.__demo.tapStop('${other}')`);
  await sleep(300);
  t.ok((await page.ev(`document.querySelector('#status').textContent`)).includes('echte game'), 'another stop still says it is played in the real game');
  page.close();
}
// 6. The pointer at the screen edge does not start a route before the Route step.
{
  const page = await open({ url: `${BASE}?e2e` });
  await page.ev('localStorage.clear()');
  await page.reload();
  await page.waitFor(`!!document.querySelector('#splashStart')`, 8000);
  await page.tap('#splashStart');
  await sleep(1200);
  await page.ev(`document.querySelectorAll('.demo-talk').forEach((d) => d.remove())`);
  for (const step of ['rotate', 'profile', 'go']) {
    await page.ev(`window.__demo.setStep('${step}'); window.__demo.run()`);
    await sleep(300);
    await page.ev(`window.__demo.tapPointer(window.__demo.state().nextId)`);
    await sleep(500);
    t.ok((await page.ev('window.__demo.route()')) === null, `edge pointer at ${step}: no route yet`);
  }
  page.close();
}
t.done();
