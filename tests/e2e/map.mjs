// The map tells the demo its view and walks the Twinny along a route.
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('map');
const page = await open({ url: `${BASE}?e2e` });
await page.tap('#splashStart');
await sleep(3000);
// Zooming by hand is unlocked from the tutorial's rotate step on.
await page.ev(`window.__demo.setStep('rotate')`);
const view = await page.ev('JSON.stringify(window.__demo.map.view())');
const v = JSON.parse(view);
t.ok(Number.isFinite(v.bearing) && Number.isFinite(v.zoom), `view() gives numbers ${view}`);

const seen = await page.ev(`new Promise((done) => { const got = []; window.__demo.map.onView((v) => got.push(v)); window.__demo.map.view(); document.querySelector('#map canvas').dispatchEvent(new WheelEvent('wheel', { deltaY: -200, clientX: 195, clientY: 500, bubbles: true })); setTimeout(() => done(got.length), 800); })`);
t.ok(seen > 0, `onView fires on zoom (${seen} calls)`);

const result = await page.ev(`(async () => {
  const p = document.querySelector('.maplibregl-marker.player, .player')?.closest('.maplibregl-marker');
  const from = window.__demo.map.player();
  const to = [from.lng + 0.001, from.lat + 0.0005];
  const t0 = performance.now();
  await window.__demo.map.walkAlong([[from.lng, from.lat], [from.lng + 0.0005, from.lat], to], 3000);
  const ms = performance.now() - t0;
  const end = window.__demo.map.player();
  return { ms, dx: Math.abs(end.lng - to[0]), dy: Math.abs(end.lat - to[1]) };
})()`);
t.ok(result.dx < 1e-6 && result.dy < 1e-6, `walkAlong ends on the last point (${result.dx}, ${result.dy})`);
t.ok(result.ms >= 2900 && result.ms <= 3600, `walkAlong takes the given time (${Math.round(result.ms)} ms)`);
t.ok(page.errors.length === 0, `no page errors ${JSON.stringify(page.errors)}`);
page.close();
t.done();
