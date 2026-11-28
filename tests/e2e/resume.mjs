// Refresh in the middle of every step: Start must pick the demo up at the same step, with the same
// spawn and nothing counted twice. A refresh mid-game replays that stop; a refresh mid-walk lands
// at stop 2. At the end the stamps and XP must equal a straight run without refreshes.
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('resume');
const XP = `(JSON.parse(localStorage.getItem('citiverse-demo.progress.v1') || '{}').xp ?? 0)`;
const step = (page) => page.ev('window.__demo.state().step');
const snap = (page) => page.ev(`({ ...window.__demo.state(), xp: ${XP}, player: window.__demo.map.player() })`);

async function rotate(page) {
  const at = (deg) => ({ x: 195 + 100 * Math.cos((deg * Math.PI) / 180), y: 354 + 100 * Math.sin((deg * Math.PI) / 180) });
  let p = at(0);
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...p, button: 'left', clickCount: 1 });
  for (let d = 5; d <= 120; d += 5) {
    p = at(d);
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...p, button: 'left', buttons: 1 });
    await sleep(16);
  }
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...p, button: 'left', clickCount: 1 });
}

async function wheel(page, deltaY, times) {
  for (let i = 0; i < times; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 195, y: 450, deltaX: 0, deltaY });
    await sleep(250);
  }
}

async function start(page) {
  await page.waitFor(`!!document.querySelector('#splashStart') && !document.querySelector('#splash').hidden`, 6000);
  await page.tap('#splashStart');
  await sleep(1500);
}

// Opens the stop, plays its game to the end (skipped) and, unless `collect` is false, takes the stamp.
async function playStop(page, collect = true) {
  await page.waitFor(`!!document.querySelector('.demo-hotspot')`, 8000);
  await sleep(400);
  await page.tap('.demo-hotspot');
  await page.waitFor(`!document.querySelector('#stopPanel').hidden`, 5000);
  await sleep(600);
  await page.tap('[data-go="help"]');
  await sleep(1500);
  await page.ev('window.__demo.skipGame()');
  await page.waitFor(`!!document.querySelector('[data-go="collect"]')`, 5000);
  await sleep(900);
  if (!collect) return;
  await page.tap('[data-go="collect"]');
  await sleep(2500);
}

// One straight run, or (with `refresh`) a reload + Start at every step.
async function run(refresh) {
  const page = await open({ url: `${BASE}?e2e` });
  await page.ev('localStorage.clear()');
  await page.reload();
  await start(page);

  const check = async (expected, label) => {
    if (!refresh) return;
    const before = await snap(page);
    await page.reload();
    await start(page);
    const after = await snap(page);
    t.ok(after.step === expected, `refresh at ${label}: resumes at ${expected} (${after.step})`);
    t.ok(after.spawnId === before.spawnId && after.nextId === before.nextId, `refresh at ${label}: same spawn and next stop`);
    t.ok(JSON.stringify(after.stamps) === JSON.stringify(before.stamps), `refresh at ${label}: stamps unchanged`);
    t.ok(after.xp === before.xp, `refresh at ${label}: XP unchanged (${before.xp} -> ${after.xp})`);
    await sleep(800);
  };

  await page.waitFor(`window.__demo.state().step === 'notice' && !!document.querySelector('.demo-talk .coach__ok')`, 6000);
  await check('notice', 'notice');
  await page.waitFor(`!!document.querySelector('.demo-talk .coach__ok')`, 6000);
  await page.tap('.demo-talk .coach__ok');
  await page.waitFor(`window.__demo.state().step === 'intro' && !!document.querySelector('.demo-talk .coach__ok')`, 6000);
  await check('intro', 'intro');
  await page.waitFor(`!!document.querySelector('.demo-talk .coach__ok')`, 6000);
  await page.tap('.demo-talk .coach__ok');
  await page.waitFor(`window.__demo.state().step === 'rotate'`, 4000);
  await check('rotate', 'rotate');
  for (let i = 0; i < 4 && (await step(page)) === 'rotate'; i++) {
    await rotate(page);
    await sleep(1200);
  }
  await page.waitFor(`window.__demo.state().step === 'zoomIn'`, 6000);
  await check('zoomIn', 'zoomIn');
  await wheel(page, -300, 4);
  await page.waitFor(`window.__demo.state().step === 'zoomOut'`, 6000);
  await check('zoomOut', 'zoomOut');
  await wheel(page, 300, 6);
  await page.waitFor(`window.__demo.state().step === 'stop1'`, 6000);
  await check('stop1', 'stop1');
  // Mid-game: the game is played to its reward screen, then the page is refreshed.
  await playStop(page, false);
  await check('stop1', 'stop1 mid-game');
  t.ok(!refresh || (await page.ev(`document.querySelector('#stopPanel').hidden`)), 'refresh mid-game: the stop is closed again');
  if (refresh) await playStop(page);
  else {
    await page.tap('[data-go="collect"]');
    await sleep(2500);
  }
  await page.waitFor(`window.__demo.state().step === 'profile'`, 6000);
  await check('profile', 'profile');
  await page.waitFor(`!!document.querySelector('.guide')`, 6000);
  await sleep(600);
  await page.tap('#levelChip');
  await page.waitFor(`!document.querySelector('#progressSheet').hidden`, 4000);
  await sleep(1200);
  await page.tap('#progressClose');
  await page.waitFor(`window.__demo.state().step === 'go'`, 6000);
  await check('go', 'go');
  await page.waitFor(`!!document.querySelector('.guide')`, 6000);
  await sleep(600);
  await page.tap('#bookToggle');
  await page.waitFor(`window.__demo.state().step === 'route'`, 6000);
  await sleep(1200);
  await check('route', 'route');
  const next = await page.ev('window.__demo.state().nextId');
  await page.waitFor(`!!document.querySelector('#book [data-route="${next}"]') && !document.querySelector('#book').closest('.sheet').hidden`, 6000);
  await sleep(1200);
  await page.tap(`#book [data-route="${next}"]`);
  await page.waitFor(`window.__demo.state().step === 'walk'`, 6000);
  await sleep(1500);
  await check('stop2', 'walk');
  if (refresh) {
    const s = await snap(page);
    t.ok(await page.ev(`window.__demo.near(window.__demo.state().nextId)`), `refresh mid-walk: player stands at stop 2 (${JSON.stringify(s.player)})`);
  }
  await page.waitFor(`window.__demo.state().step === 'stop2'`, 30000);
  await playStop(page);
  await page.waitFor(`window.__demo.state().step === 'end'`, 6000);
  await check('end', 'end');
  const s = await snap(page);
  t.ok(page.errors.length === 0, `${refresh ? 'refreshed' : 'straight'} run: no page errors ${JSON.stringify(page.errors)}`);
  page.close();
  return s;
}

const straight = await run(false);
const refreshed = await run(true);
t.ok(Object.keys(refreshed.stamps).length === 2, `refreshed run ends with two stamps (${Object.keys(refreshed.stamps).length})`);
t.ok(refreshed.xp === straight.xp, `refreshed run XP equals a straight run (${refreshed.xp} vs ${straight.xp})`);
t.done();
