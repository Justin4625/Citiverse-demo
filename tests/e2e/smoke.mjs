// The stripped demo loads without GPS, test mode or AI, and settings only shows the credits.
import { open, checker, sleep } from './cdp.mjs';

const t = checker('smoke');
for (const [width, height] of [[390, 844], [390, 667]]) {
  const page = await open({
    width,
    height,
    init: `window.__geo = 0; navigator.geolocation.watchPosition = () => { window.__geo++; return 0; }; navigator.geolocation.getCurrentPosition = () => { window.__geo++; };`,
  });
  await page.tap('#splashStart');
  await sleep(4000);
  const size = `${width}x${height}`;
  t.ok(await page.ev(`document.querySelector('#testToggle') === null`), `${size} no test mode switch`);
  t.ok(await page.ev(`document.querySelector('#reset') === null`), `${size} no reset button`);
  t.ok(!page.requests.some((u) => u.includes('11434') || u.includes('/api/')), `${size} no AI requests`);
  t.ok((await page.ev('window.__geo')) === 0, `${size} GPS never asked`);
  await page.tap('#toolsToggle');
  await sleep(500);
  const menu = await page.ev(`[...document.querySelectorAll('#toolsMenu > *')].filter((n) => n.offsetParent !== null).map((n) => n.tagName + ':' + n.textContent.trim().slice(0, 12))`);
  t.ok(menu.length === 1 && menu[0].startsWith('DETAILS:Bronnen'), `${size} settings only shows Bronnen (${JSON.stringify(menu)})`);
  t.ok(page.errors.length === 0, `${size} no page errors ${JSON.stringify(page.errors)}`);
  await page.shot('smoke');
  page.close();
}
t.done();
