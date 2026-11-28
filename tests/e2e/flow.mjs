// The whole demo, start to end, through real taps and gestures; plus the cases most likely to
// break it: a double tap on a stop, closing a stop mid-game, and the router being offline.
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('flow');
const runs = [
  { width: 390, height: 844, block: [] },
  { width: 390, height: 667, block: ['routing.openstreetmap.de'] },
];

const step = (page) => page.ev('window.__demo.state().step');

// Every text the demo says has a recording in the speaker's voice (audio/voices.json via js/tts.js).
async function recorded(page, selector, label) {
  await page.waitFor(`!!document.querySelector(${JSON.stringify(selector)})`, 6000);
  const missing = await page.ev(`import('${BASE}js/tts.js').then((m) => [...document.querySelectorAll(${JSON.stringify(selector)})].filter((b) => !m.fileFor(b)).map((b) => m.textOf(b)))`);
  t.ok(missing.length === 0, `${label} has a recording ${missing.length ? JSON.stringify(missing) : ''}`);
}
const tip = '.guide__bubble';

async function rotate(page, height) {
  // One finger dragged in a wide circle around the lower middle of the screen.
  const cx = 195;
  const cy = Math.round(height * 0.42);
  const at = (deg) => ({ x: cx + 100 * Math.cos((deg * Math.PI) / 180), y: cy + 100 * Math.sin((deg * Math.PI) / 180) });
  let p = at(0);
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button: 'left', clickCount: 1 });
  for (let d = 5; d <= 120; d += 5) {
    p = at(d);
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...p, button: 'left', buttons: 1 });
    await sleep(16);
  }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button: 'left', clickCount: 1 });
}

async function wheel(page, deltaY, times = 4) {
  for (let i = 0; i < times; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 450, deltaX: 0, deltaY });
    await sleep(250);
  }
}

async function playStop(page, size, label) {
  await page.waitFor(`!!document.querySelector('.demo-hotspot')`, 8000);
  await sleep(400);
  await page.tap('.demo-hotspot');
  await page.waitFor(`!document.querySelector('#stopPanel').hidden`, 5000);
  await sleep(600);
  await page.tap('[data-go="help"]');
  await sleep(1500);
  await page.ev('window.__demo.skipGame()');
  await page.waitFor(`!!document.querySelector('[data-go="collect"]')`, 5000);
  await sleep(900); // the reward screen fades in; a player taps after it settles
  t.ok(!(await page.ev(`!!document.querySelector('[data-go="again"]')`)), `${size} ${label}: no replay button`);
  if (process.env.DEBUG) console.log('before collect', await page.ev(`(() => { const b = document.querySelector('[data-go="collect"]').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2).outerHTML.slice(0, 90); })()`));
  await page.tap('[data-go="collect"]');
  // The stamp moment plays out first: taps are shielded and no tip shows yet.
  await sleep(500);
  t.ok(await page.ev(`!!document.querySelector('.demo-shield') && !document.querySelector('.guide')`), `${size} ${label}: the stamp animation plays first, taps blocked`);
  await sleep(2500);
  if (process.env.DEBUG) console.log('after collect', JSON.stringify(await page.ev('window.__demo.state()')), page.errors, await page.ev(`JSON.stringify({ panel: !document.querySelector('#stopPanel').hidden, text: document.querySelector('#stopPanel').innerText.slice(-60) })`));
}

for (const { width, height, block } of runs) {
  const size = `${width}x${height}${block.length ? ' router offline' : ''}`;
  const page = await open({ width, height, url: `${BASE}?e2e`, block });
  await page.ev('localStorage.clear()');
  await page.reload();
  await page.tap('#splashStart');
  await page.waitFor(`!!document.querySelector('.demo-talk .coach__ok')`, 6000);
  await page.shot('flow-notice');
  await recorded(page, '.demo-talk__line', `${size} notice`);
  t.ok((await step(page)) === 'notice', `${size} starts with the demo notice`);
  await page.tap('.demo-talk .coach__ok');
  await page.waitFor(`window.__demo.state().step === 'intro' && !!document.querySelector('.demo-talk .coach__ok')`, 6000);
  t.ok((await page.ev(`[...document.querySelectorAll('.demo-talk')].at(-1).querySelectorAll('.demo-talk__line').length`)) === 2, `${size} the Buddy says two lines`);
  await page.shot('flow-intro');
  await recorded(page, '.demo-talk__line', `${size} intro`);
  await page.tap('.demo-talk .coach__ok');
  await page.waitFor(`window.__demo.state().step === 'rotate'`, 4000);
  await sleep(800);
  await page.shot('flow-rotate');
  await recorded(page, tip, `${size} rotate tip`);
  // Review focus 5: a tip still being read aloud stops when its step is done.
  await page.tap('.guide__bubble .tts');
  await sleep(500);
  const reading = await page.ev(`import('${BASE}js/tts.js').then((m) => m.speaking())`);
  // Like a player, try again when one turn was not enough.
  for (let i = 0; i < 3 && (await step(page)) === 'rotate'; i++) {
    await rotate(page, height);
    await sleep(1200);
  }
  await page.waitFor(`window.__demo.state().step === 'zoomIn'`, 6000);
  t.ok(true, `${size} turning the map moves on`);
  await sleep(800);
  t.ok(reading && !(await page.ev(`import('${BASE}js/tts.js').then((m) => m.speaking())`)), `${size} read-aloud stops when the tip's step is done (was reading: ${reading})`);
  t.ok(await page.ev('speechSynthesis.speaking === false'), `${size} the browser voice is silent after the step`);
  await recorded(page, tip, `${size} zoom-in tip`);
  await wheel(page, -300);
  await page.waitFor(`window.__demo.state().step === 'zoomOut'`, 6000);
  await sleep(800);
  await recorded(page, tip, `${size} zoom-out tip`);
  await wheel(page, 300, 6);
  await page.waitFor(`window.__demo.state().step === 'stop1'`, 6000);
  t.ok(true, `${size} zooming in and out moves on`);

  // Review focus 1: a double tap on the stop opens one panel and moves nothing on.
  await page.waitFor(`!!document.querySelector('.demo-hotspot')`, 8000);
  await sleep(500);
  await page.shot('flow-stop1');
  await recorded(page, tip, `${size} stop 1 tip`);
  const spot = await page.ev(`(() => { const r = document.querySelector('.demo-hotspot').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await page.tapAt(spot.x, spot.y);
  await sleep(40);
  await page.tapAt(spot.x, spot.y);
  await sleep(1500);
  t.ok(await page.ev(`!document.querySelector('#stopPanel').hidden`), `${size} double tap opens the stop`);
  t.ok((await page.ev('window.__demo.opens')) === 1, `${size} double tap opens it once (${await page.ev('window.__demo.opens')})`);
  t.ok((await step(page)) === 'stop1', `${size} double tap does not skip a step`);

  // Review focus 2: closing the stop mid-game keeps the step and the stop.
  await page.tap('[data-go="help"]');
  await sleep(1500);
  await page.ev(`document.querySelector('.guide')?.remove()`);
  await page.tap('#stopPanel [data-close]');
  await sleep(1500);
  t.ok((await step(page)) === 'stop1', `${size} closing mid-game keeps the step`);
  t.ok(!(await page.ev(`!!window.__demo.state().stamps[window.__demo.state().spawnId]`)), `${size} closing mid-game gives no stamp`);

  await playStop(page, size, 'stop 1');
  await page.waitFor(`window.__demo.state().step === 'profile'`, 6000);
  t.ok(true, `${size} collecting stop 1 moves on`);
  await sleep(800);
  await recorded(page, tip, `${size} profile tip`);
  await page.tap('#levelChip');
  await page.waitFor(`!document.querySelector('#progressSheet').hidden`, 4000);
  await sleep(1200);
  t.ok(await page.ev(`!document.querySelector('.guide.is-on') && document.querySelector('#progressSheet').contains(document.elementFromPoint(195, ${Math.round(height * 0.6)}))`), `${size} the profile can be looked through first (no tip over it)`);
  await sleep(3500);
  await page.shot('flow-profile');
  t.ok(await page.ev(`document.querySelector('#progressClose').classList.contains('demo-glow') && document.querySelector('#progressSheet').contains(document.elementFromPoint(195, ${Math.round(height * 0.4)}))`), `${size} then the close button lights up, the sheet stays usable`);
  await recorded(page, tip, `${size} profile-close tip`);
  await page.tap('#progressClose');
  await page.waitFor(`window.__demo.state().step === 'go'`, 6000);
  await sleep(800);
  await recorded(page, tip, `${size} GO tip`);
  await page.tap('#bookToggle');
  await page.waitFor(`window.__demo.state().step === 'route'`, 6000);
  await sleep(1200);
  t.ok(await page.ev(`!document.querySelector('.guide.is-on') && !!document.querySelector('#book').closest('.sheet').contains(document.elementFromPoint(195, ${Math.round(height * 0.6)}))`), `${size} the stamp book can be looked through first (no tip over it)`);
  await sleep(3500);
  await page.shot('flow-route');
  await recorded(page, tip, `${size} route tip`);
  const next = await page.ev('window.__demo.state().nextId');
  await page.tap(`#book [data-route="${next}"]`);
  await page.waitFor(`window.__demo.state().step === 'walk'`, 6000);
  await sleep(1500);
  await page.shot('flow-walk');
  await recorded(page, tip, `${size} walk tip`);
  t.ok(await page.ev(`!document.querySelector('#bookToggle').hasAttribute('data-locked')`), `${size} the map stays usable while walking`);
  await page.waitFor(`window.__demo.state().step === 'stop2'`, 30000);
  t.ok(true, `${size} the walk arrives at stop 2`);
  await sleep(800);
  await recorded(page, tip, `${size} stop 2 tip`);

  await playStop(page, size, 'stop 2');
  await page.waitFor(`window.__demo.state().step === 'end'`, 6000);
  const s = await page.ev('window.__demo.state()');
  t.ok(Object.keys(s.stamps).length === 2 && s.stamps[s.spawnId] && s.stamps[s.nextId], `${size} ends with the two stamps`);
  await recorded(page, '.demo-end [data-tts], .demo-end .demo-talk__line', `${size} end screen`);
  await page.shot('flow-end');
  t.ok(page.errors.length === 0, `${size} no page errors ${JSON.stringify(page.errors)}`);
  page.close();
}
t.done();
