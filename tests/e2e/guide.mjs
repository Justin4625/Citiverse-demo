// The guide can show a talking Buddy, leave the map free for gesture steps, and still spotlight
// a button; practice rounds in the games look as before (no Buddy).
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('guide');
for (const [width, height] of [[390, 844], [390, 667]]) {
  const size = `${width}x${height}`;
  const page = await open({ width, height, url: `${BASE}?e2e` });
  await page.tap('#splashStart');
  await sleep(2500);
  // The demo's own notice is not part of this test.
  await page.ev(`document.querySelectorAll('.demo-talk').forEach((d) => d.remove())`);
  await page.ev(`window.__demo.setStep('rotate')`);
  await page.ev(`import('./js/games/guide.js').then(({ guide }) => {
    window.__ok = false;
    window.__cancel = guide(document.body, [
      { text: 'Draai de kaart met je vinger.', free: true, wait: () => window.__ok },
      { target: '#bookToggle', text: 'Tik op GO.', wait: 'ok' },
    ], { buddy: 'img/dcr/buddy-privacy.png', voice: 'jongen' });
  })`);
  await sleep(700);
  t.ok(await page.ev(`!!document.querySelector('.guide .guide__buddy')`), `${size} the Buddy shows in the bubble`);
  t.ok(await page.ev(`document.querySelector('.guide__bubble').dataset.voice === 'jongen'`), `${size} the bubble carries the voice`);
  t.ok(await page.ev(`[...document.querySelectorAll('.guide__block')].every((b) => b.offsetWidth * b.offsetHeight === 0 || getComputedStyle(b).display === 'none')`), `${size} a free step dims nothing`);
  const hit = await page.ev(`(() => { const r = document.querySelector('#map').getBoundingClientRect(); const el = document.elementFromPoint(r.width / 2, r.height * 0.45); return el?.tagName + '.' + el?.className; })()`);
  t.ok(hit.startsWith('CANVAS') || hit.includes('maplibregl'), `${size} the map takes touches in a free step (${hit})`);
  const bubble = await page.ev(`(() => { const b = document.querySelector('.guide__bubble').getBoundingClientRect(); const logo = document.querySelector('#levelChip').getBoundingClientRect(); return { top: b.top, bottom: b.bottom, logoBottom: logo.bottom }; })()`);
  t.ok(bubble.top >= bubble.logoBottom - 30 && bubble.bottom < height / 2, `${size} a free step's bubble sits high, under the top buttons (${JSON.stringify(bubble)})`);
  await page.shot('guide-free');

  await page.ev('window.__ok = true');
  await sleep(900);
  const blocks = await page.ev(`[...document.querySelectorAll('.guide__block')].map((b) => b.offsetWidth * b.offsetHeight).reduce((a, b) => a + b, 0)`);
  t.ok(blocks > 10000, `${size} a target step dims around the button (${blocks})`);
  await page.shot('guide-target');
  await page.ev('window.__cancel()');
  await sleep(400);

  // A practice round in a game: no Buddy in its bubbles.
  await page.ev(`window.__demo.setStep('stop1')`);
  const spawn = await page.ev('window.__demo.state().spawnId');
  await page.ev(`window.__demo.place('${spawn}')`);
  await sleep(800);
  await page.ev(`window.__demo.tapStop('${spawn}')`);
  await sleep(1500);
  await page.tap('[data-go="help"]');
  await sleep(2500);
  t.ok(await page.ev(`!!document.querySelector('.guide') && !document.querySelector('.guide__buddy')`), `${size} practice round guide has no Buddy`);
  t.ok(page.errors.length === 0, `${size} no page errors ${JSON.stringify(page.errors)}`);
  page.close();
}
t.done();
