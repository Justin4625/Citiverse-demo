// Buttons the demo has not unlocked yet are grey and do nothing; unlocked ones work.
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('locks');
for (const [width, height] of [[390, 844], [390, 667]]) {
  const size = `${width}x${height}`;
  const page = await open({ width, height, url: `${BASE}?e2e` });
  await page.tap('#splashStart');
  await sleep(2500);
  await page.ev(`window.__demo.setStep('rotate')`);
  await sleep(200);

  t.ok(await page.ev(`document.querySelector('#bookToggle').hasAttribute('data-locked')`), `${size} GO is locked at rotate`);
  await page.tap('#bookToggle');
  await sleep(600);
  t.ok(await page.ev(`document.querySelector('#sheet').hidden`), `${size} locked GO does not open the stamp book`);
  t.ok(await page.ev(`document.querySelector('#bookToggle').classList.contains('is-wobble')`), `${size} locked GO wobbles`);
  await page.tap('#levelChip');
  await sleep(600);
  t.ok(await page.ev(`document.querySelector('#progressSheet').hidden`), `${size} locked profile does not open`);
  t.ok(await page.ev(`!document.querySelector('.tools__btn').closest('[data-locked]')`), `${size} settings is never locked`);

  await page.ev(`window.__demo.setStep('go')`);
  await sleep(200);
  t.ok(await page.ev(`!document.querySelector('#bookToggle').hasAttribute('data-locked')`), `${size} GO unlocked at go`);
  await page.tap('#bookToggle');
  await sleep(900);
  t.ok(await page.ev(`!document.querySelector('#sheet').hidden`), `${size} unlocked GO opens the stamp book`);

  await page.ev(`window.__demo.setStep('route')`);
  await sleep(300);
  const next = await page.ev(`window.__demo.state().nextId`);
  const open_ = await page.ev(`[...document.querySelectorAll('#book [data-route], #book [data-play], #book [data-id]')].filter((b) => !b.hasAttribute('data-locked')).map((b) => b.outerHTML.match(/data-(route|play|id)="([^"]*)"/).slice(1).join(':'))`);
  t.ok(open_.length === 1 && open_[0] === `route:${next}`, `${size} only the route to ${next} is open in the book (${JSON.stringify(open_)})`);

  // A locked stop on the map does nothing.
  await page.ev(`window.__demo.setStep('intro')`);
  await page.ev(`window.__demo.tapStop(window.__demo.state().spawnId)`);
  await sleep(1200);
  t.ok(await page.ev(`document.querySelector('#stopPanel').hidden`), `${size} locked stop does not open`);
  await page.ev(`window.__demo.setStep('stop1')`);
  await page.ev(`window.__demo.tapStop(window.__demo.state().spawnId)`);
  await sleep(1500);
  t.ok(await page.ev(`!document.querySelector('#stopPanel').hidden`), `${size} unlocked stop opens`);
  t.ok(page.errors.length === 0, `${size} no page errors ${JSON.stringify(page.errors)}`);
  await page.shot('locks');
  page.close();
}
t.done();
