// The end screen: thanks, the two stamps, the total XP and one line about the full game. "Speel
// opnieuw" clears the demo (step, stamps, XP) so the next person starts fresh on the same phone.
import { open, checker, sleep, BASE } from './cdp.mjs';

const t = checker('end');
const page = await open({ url: `${BASE}?e2e` });
// A finished demo: two stamps and 400 XP, as after a straight run.
await page.ev(`(() => {
  localStorage.clear();
  const now = Date.now();
  localStorage.setItem('citiverse-demo.flow.v1', JSON.stringify({ step: 'end', spawnId: 'markthal', nextId: 'kubuswoningen', stamps: { markthal: now, kubuswoningen: now }, xpCounted: { markthal: 200, kubuswoningen: 200 } }));
  localStorage.setItem('citiverse-demo.stamps.v1', JSON.stringify({ markthal: new Date().toISOString(), kubuswoningen: new Date().toISOString() }));
  localStorage.setItem('citiverse-demo.progress.v1', JSON.stringify({ xp: 400 }));
})()`);
await page.reload();
await page.tap('#splashStart');
await page.waitFor(`!!document.querySelector('.demo-end')`, 6000);
await sleep(1200);
await page.shot('end');
const text = await page.ev(`document.querySelector('.demo-end').textContent`);
t.ok(text.includes('Bedankt voor het spelen!'), 'end screen thanks the player');
t.ok(text.includes('400 XP'), `end screen shows the total XP (${JSON.stringify(text)})`);
t.ok(text.includes('meer stops en digitale rechten'), 'end screen says the full game has more stops and rights');
t.ok(text.includes('Afsluiten'), 'end screen button says Afsluiten');
t.ok((await page.ev(`document.querySelectorAll('.demo-end__stamp').length`)) === 2, 'end screen shows the two stamps');
t.ok(await page.ev(`document.querySelector('.demo-end').dataset.voice === 'verteller'`), 'end screen is read by the narrator');
// Fits a phone: nothing sticks out of the screen.
t.ok(await page.ev(`(() => { const r = document.querySelector('.demo-end').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })()`), 'end screen fits at 390x844');

await page.tap('.demo-end [data-go="again"]');
await sleep(2500);
await page.waitFor(`!!document.querySelector('#splashStart') && !document.querySelector('#splash').hidden`, 6000);
const s = await page.ev(`({ ...window.__demo.state(), xp: JSON.parse(localStorage.getItem('citiverse-demo.progress.v1') || '{}').xp ?? 0, saved: localStorage.getItem('citiverse-demo.stamps.v1') })`);
t.ok(s.step === 'notice', `after Afsluiten the demo starts over (${s.step})`);
t.ok(Object.keys(s.stamps).length === 0 && !s.saved, 'after Afsluiten there are no stamps');
t.ok(s.xp === 0, `after Afsluiten XP is 0 (${s.xp})`);
await page.tap('#splashStart');
await page.waitFor(`!!document.querySelector('.demo-talk .coach__ok')`, 6000);
t.ok(true, 'the notice shows again');
t.ok(page.errors.length === 0, `no page errors ${JSON.stringify(page.errors)}`);
page.close();
t.done();
