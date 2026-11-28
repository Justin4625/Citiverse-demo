// Runs the demo step by step (order in flow.js): the notice, the Buddy at your start stop, the map
// tutorial, stop 1, your profile, the stamp book and route, the walk, stop 2 and the end. Every
// step waits for the real action; nothing can be skipped. The game itself (map, stop panel,
// sheets) stays in app.js; this file only drives it.

import { LOCATIONS, photoUrl } from '../locations.js';
import { STOPS } from '../stops.js';
import { buddyUrl, themeVars } from '../brand.js';
import { guide } from '../games/guide.js';
import { hide } from '../ui.js';
import { advance, collectOnce, walkMs } from './flow.js';
import { NOTICE, TIPS, END, here, BUDDY_VOICE } from './texts.js';
import { distanceM } from '../geo.js';

const TURN_DEG = 45;
const BROWSE_MS = 4000; // time to look around a sheet before the tip comes
const ZOOM_STEP = 0.7;
const byId = (id) => LOCATIONS.find((l) => l.id === id);
const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Who greets you at a stop: the same words as the stop screen (already recorded per Buddy).
export function introLine(id) {
  const { name, role } = STOPS[id].character;
  return `Hoi, ik ben ${name}! Ik werk hier als ${role}. ${STOPS[id].hook}`;
}

// A Buddy (or the logo) with a few lines and one button. Resolves when the button is tapped.
function talk({ img, title = '', lines, button, voice, theme }) {
  return new Promise((resolve) => {
    const el = document.createElement('section');
    el.className = 'coach demo-talk';
    el.setAttribute('role', 'dialog');
    if (theme) el.setAttribute('style', themeVars(theme));
    el.dataset.voice = voice;
    el.innerHTML = `
      <img class="coach__buddy" src="${img}" alt="">
      <div class="coach__text">
        ${title ? `<strong>${escape(title)}</strong>` : ''}
        <div class="demo-talk__lines">${lines.map((l) => `<p class="demo-talk__line">${escape(l)}</p>`).join('')}</div>
      </div>
      <button class="btn btn--action coach__ok">${escape(button)}</button>`;
    document.body.append(el);
    el.querySelector('.coach__ok').addEventListener('click', () => {
      // The next step starts once this one is gone, so two dialogs never overlap.
      hide(el, { then: () => {
        el.remove();
        resolve();
      } });
    }, { once: true });
  });
}

// An invisible button over a 3D stop, so the guide can point at it and a tap reaches the stop.
function hotspot(gameMap, id, onTap) {
  const el = document.createElement('button');
  el.className = 'demo-hotspot';
  el.setAttribute('aria-label', byId(id).name);
  document.body.append(el);
  let frame = 0;
  const follow = () => {
    const p = gameMap.stopScreenPoint(id);
    if (p) Object.assign(el.style, { left: `${p.x}px`, top: `${p.y}px` });
    frame = requestAnimationFrame(follow);
  };
  follow();
  el.addEventListener('click', () => onTap(id));
  return () => {
    cancelAnimationFrame(frame);
    el.remove();
  };
}

// ctx: { gameMap, els, get(), set(state), actions: { placePlayer(fix), standAt(loc), tapStop(id),
//        awaitRoute() -> Promise<{ coords }>, isOpen(el), openBook(), stopBusy(), routeTo() -> id|null, afterStamp() -> Promise, totalXp(), restart() } }
export function createDemo({ gameMap, els, get, set, actions }) {
  let cleanups = [];
  const clear = () => {
    cleanups.forEach((fn) => fn());
    cleanups = [];
  };
  const guideOpts = () => ({ buddy: buddyUrl(get().spawnId), voice: BUDDY_VOICE[get().spawnId] });
  const show = (steps, onDone) => cleanups.push(guide(document.body, steps, { ...guideOpts(), onDone }));

  function next(from) {
    const before = get().step;
    set(advance(get(), from));
    if (get().step !== before) run();
  }

  const turnedSince = (start) => {
    const d = Math.abs(((gameMap.view().bearing - start + 540) % 360) - 180);
    return d >= TURN_DEG;
  };

  // Lights up the button a sheet tip talks about, until the step ends.
  function glow(el) {
    el?.classList.add('demo-glow');
    cleanups.push(() => el?.classList.remove('demo-glow'));
  }

  // First free time to scroll through an open sheet, then a tip at the bottom that covers nothing.
  function browse(text, wait, light, onDone) {
    const timer = setTimeout(() => {
      glow(light());
      show([{ free: true, low: true, text, wait }], onDone);
    }, BROWSE_MS);
    cleanups.push(() => clearTimeout(timer));
  }

  function stopStep(id, tip) {
    cleanups.push(hotspot(gameMap, id, actions.tapStop));
    show([{ target: '.demo-hotspot', text: tip, pad: 4 }], () => {});
  }

  const STEPS = {
    async notice() {
      await talk({ img: 'img/dcr/logo.png', title: NOTICE.title, lines: NOTICE.lines, button: NOTICE.button, voice: 'verteller' });
      next('notice');
    },
    async intro() {
      const id = get().spawnId;
      await talk({ img: buddyUrl(id), lines: [introLine(id), here(byId(id))], button: 'Verder', voice: BUDDY_VOICE[id], theme: id });
      next('intro');
    },
    rotate() {
      const start = gameMap.view().bearing;
      show([{ free: true, text: TIPS.rotate, wait: () => turnedSince(start) }], () => next('rotate'));
    },
    zoomIn() {
      const v = gameMap.view();
      const goal = Math.min(v.zoom + ZOOM_STEP, v.maxZoom - 0.05);
      show([{ free: true, text: TIPS.zoomIn, wait: () => gameMap.view().zoom >= goal }], () => next('zoomIn'));
    },
    zoomOut() {
      const v = gameMap.view();
      const goal = Math.max(v.zoom - ZOOM_STEP, v.minZoom + 0.05);
      show([{ free: true, text: TIPS.zoomOut, wait: () => gameMap.view().zoom <= goal }], () => next('zoomOut'));
    },
    stop1() {
      stopStep(get().spawnId, TIPS.stop1);
    },
    // Open your profile, look around as long as you like, then close it.
    profile() {
      show([{ target: '#levelChip', text: TIPS.profile, wait: () => actions.isOpen(els.progressSheet) }], () => {
        const closed = () => els.progressSheet.hidden;
        browse(TIPS.profileClose, closed, () => els.progressSheet.querySelector('#progressClose'), () => next('profile'));
        // Closed before the tip came: move on all the same.
        const watch = setInterval(() => closed() && (clearInterval(watch), next('profile')), 200);
        cleanups.push(() => clearInterval(watch));
      });
    },
    go() {
      show([{ target: '#bookToggle', text: TIPS.go }], () => next('go'));
    },
    // Look through the stamp book, then tap Route on the next stop (its button lights up).
    route() {
      const id = get().nextId;
      // After a refresh the stamp book is closed again; the step starts inside it.
      actions.openBook();
      const routed = () => actions.routeTo() === id;
      browse(TIPS.route, routed, () => document.querySelector(`#book [data-route="${id}"]`), () => {});
      const watch = setInterval(() => {
        if (routed()) next('route');
        // Book closed without a route: back to "tap GO".
        else if (els.sheet.hidden) {
          set({ ...get(), step: 'go' });
          run();
        }
      }, 200);
      cleanups.push(() => clearInterval(watch));
    },
    async walk() {
      let arrived = false;
      show([{ free: true, text: TIPS.walk, wait: () => arrived }], () => {});
      const loc = byId(get().nextId);
      const route = await actions.awaitRoute();
      let metres = 0;
      for (let i = 1; i < route.coords.length; i++) {
        const [a, b] = [route.coords[i - 1], route.coords[i]];
        metres += distanceM({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] });
      }
      await gameMap.walkAlong(route.coords, walkMs(metres));
      actions.placePlayer(actions.standAt(loc));
      arrived = true;
      setTimeout(() => next('walk'), 400);
    },
    stop2() {
      stopStep(get().nextId, TIPS.stop2);
    },
    // Thanks, the two stamps and the XP; "Speel opnieuw" clears the demo for the next player.
    end() {
      const s = get();
      const el = document.createElement('section');
      el.className = 'demo-end';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-labelledby', 'demoEndTitle');
      el.dataset.voice = 'verteller';
      const stamp = (id) => {
        const loc = byId(id);
        return `<li class="demo-end__stamp" style="${themeVars(id)}"><img src="${photoUrl(loc)}" alt="" style="object-position:${loc.focus ?? '50% 50%'}"><span>${escape(loc.name)}</span></li>`;
      };
      el.innerHTML = `
        <div class="demo-end__card">
          <img class="demo-end__logo" src="img/dcr/logo.png" alt="">
          <div class="demo-end__words" data-tts="${escape(`${END.title} ${END.line}`)}">
            <h2 id="demoEndTitle" class="demo-end__title">${escape(END.title)}</h2>
            <ul class="demo-end__stamps">${[s.spawnId, s.nextId].filter((id) => s.stamps[id]).map(stamp).join('')}</ul>
            <p class="demo-end__xp"><strong>${actions.totalXp()} XP</strong> verdiend</p>
            <p class="demo-end__line">${escape(END.line)}</p>
          </div>
          <button class="btn btn--action demo-end__again" data-go="again">${escape(END.button)}</button>
        </div>`;
      document.body.append(el);
      el.querySelector('[data-go="again"]').addEventListener('click', () => actions.restart(), { once: true });
      cleanups.push(() => el.remove());
    },
  };

  function run() {
    clear();
    STEPS[get().step]?.();
  }

  return {
    run,
    // The stop panel closed: still on a stop step without its stamp means it was closed early,
    // so point at the stop again. Not when the stop was tapped again meanwhile: the guide's
    // dimmed screen would then lie over the opening stop and block its buttons.
    onPanelClosed() {
      setTimeout(() => {
        const s = get();
        const id = s.step === 'stop1' ? s.spawnId : s.step === 'stop2' ? s.nextId : null;
        if (id && !s.stamps[id] && !actions.stopBusy()) run();
      }, 600);
    },
    // The stamp is saved at once (a refresh keeps it); the next step starts after its animation.
    onCollected(loc, xp) {
      const s = get();
      const { state } = collectOnce(s, loc.id, xp);
      const from = s.step === 'stop1' && loc.id === s.spawnId ? 'stop1' : s.step === 'stop2' && loc.id === s.nextId ? 'stop2' : null;
      set(advance(state, from));
      if (get().step !== s.step) {
        clear();
        actions.afterStamp().then(run);
      }
    },
  };
}
