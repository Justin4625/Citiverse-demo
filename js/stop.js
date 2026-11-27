// The panel that opens at a stop: meet the character, play the minigame, see your XP and hear
// the secret (the demo has no AI chat). On site, "Stempel pakken" then closes the panel and hands
// back to the map's own stamp celebration. From a distance you get half XP and no stamp.

import { STOPS } from './stops.js';
import { photoUrl } from './locations.js';
import { GAMES } from './games/index.js';
import { escapeHtml } from './games/kit.js';
import { buddyUrl, iconUrl, stampUrl, themeVars } from './brand.js';
import { show, hide } from './ui.js';

export function hasStop(id) {
  return Boolean(STOPS[id]);
}

export function characterOf(id) {
  return STOPS[id]?.character ?? null;
}

const CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

// onCollect(loc): save the stamp. onPlayed(loc, result, { onSite, gameId }): record XP, returns
// the outcome from progress.recordGame. getDifficulty(): 0..4 from the player's level.
// replay: offer "Nog een keer spelen" after a game (the demo has none).
export function createStopPanel(root, { onCollect, onPlayed, getDifficulty, onRoute = () => {}, onClose = () => {}, replay = false }) {
  let loc = null;
  let stop = null;
  let cleanupGame = null;
  let collected = false;
  let onSite = true;

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]') || (e.target === root && !root.dataset.keepOpen)) close();
  });

  // locked: no close button and no closing by tapping beside the card, so a stamp that is
  // ready to collect after a game can't be lost by accident.
  function shell(bodyHtml, { banner = false, hero = false, game = false, locked = false } = {}) {
    // The card slides up only when the panel opens; a new step inside it just fades its content in.
    const opening = root.hidden || root.classList.contains('is-leaving');
    if (locked) root.dataset.keepOpen = '1';
    else delete root.dataset.keepOpen;
    const { name, role } = stop.character;
    root.innerHTML = `
      <div class="stop-panel__card${game ? ' stop-panel__card--game' : ''}${opening ? '' : ' is-step'}" style="${themeVars(loc.id)}">
        <div class="sheet__grip" aria-hidden="true"></div>
        ${game ? `<img class="stop-panel__ghost" src="${buddyUrl(loc.id)}" alt="" aria-hidden="true">` : ''}
        ${banner ? `<div class="stop-panel__banner"><img src="${photoUrl(loc)}" alt="" style="object-position:${loc.focus}"><img class="stop-panel__icon" src="${iconUrl(loc.id)}" alt="Thema ${escapeHtml(stop.theme)}"></div>` : ''}
        ${hero ? `<header class="stop-hero">
          <img class="stop-hero__photo" src="${photoUrl(loc)}" alt="" style="object-position:${loc.focus}">
          <img class="stop-hero__icon" src="${iconUrl(loc.id)}" alt="Thema ${escapeHtml(stop.theme)}">
          <button class="sheet__close stop-hero__close" data-close aria-label="Sluiten">${CLOSE_ICON}</button>
          <img class="stop-hero__buddy" src="${buddyUrl(loc.id)}" alt="">
          <div class="stop-hero__who">
            <small>${escapeHtml(loc.name)}</small>
            <strong>${name}</strong>
          </div>
        </header>` : `<header class="stop-panel__head">
          <span class="stop-panel__badge" aria-hidden="true"><img src="${buddyUrl(loc.id)}" alt=""></span>
          <div class="stop-panel__who">
            <small>${escapeHtml(loc.name)} · ${escapeHtml(stop.theme)}</small>
            <strong>${name}</strong>
            <span>${role}</span>
          </div>
          ${locked ? '' : `<button class="sheet__close" data-close aria-label="Sluiten">${CLOSE_ICON}</button>`}
        </header>`}
        <div class="stop-panel__body">${bodyHtml}</div>
      </div>`;
    show(root);
    root.querySelector('.stop-panel__card').scrollTop = 0;
    return root.querySelector('.stop-panel__body');
  }

  function showIntro() {
    const game = GAMES[stop.game];
    const body = shell(
      `
      <p class="speech speech--in speech--hero"><span class="speech__hi">Hoi, ik ben ${escapeHtml(stop.character.name)}! Ik werk hier als ${escapeHtml(stop.character.role)}.</span>${escapeHtml(stop.hook ?? stop.problem)}</p>
      <div class="stop-tiles">
        <div class="stop-tile">
          <small>Minigame</small>
          <strong>${escapeHtml(stop.card.title)}</strong>
        </div>
        <div class="stop-tile stop-tile--prize${collected ? ' is-done' : ''}">
          <img src="${stampUrl(loc.id)}" alt="">
          <small>${collected ? 'Al verdiend' : 'Beloning'}</small>
          <strong>${collected ? 'Stempel ✓' : 'Stempel'}</strong>
          <span>+ tot 200 XP</span>
        </div>
      </div>
      <div class="stop-fact"><small>Wist je dat?</small><p>${escapeHtml(stop.fact ?? stop.facts[0])}</p></div>
      <div class="stop-panel__actions">
        ${onSite
          ? `<button class="btn btn--action btn--play" data-go="help">
              ${game ? `Help ${stop.character.name}` : 'Bekijk de minigame'}
            </button>`
          : `<button class="btn btn--action btn--play" data-go="route">
              Route naar ${escapeHtml(loc.name)}<small>Spelen kan alleen op de plek zelf</small>
            </button>`}
      </div>`,
      { hero: true },
    );
    // The minigame is only played at the place itself; from afar you get the way there.
    body.querySelector('[data-go="help"]')?.addEventListener('click', game ? showGame : showCard);
    body.querySelector('[data-go="route"]')?.addEventListener('click', () => onRoute(loc));
  }

  function showCard() {
    const body = shell(`
      <div class="game-card">
        <small>Minigame · komt eraan</small>
        <strong>${escapeHtml(stop.card.title)}</strong>
        <p>${escapeHtml(stop.card.text)}</p>
      </div>
      <div class="stop-panel__actions">
        <button class="btn btn--action" data-go="reward">Verder</button>
        <button class="btn" data-go="back">Terug</button>
      </div>`);
    body.querySelector('[data-go="reward"]').addEventListener('click', () => showReward(null, null));
    body.querySelector('[data-go="back"]').addEventListener('click', showIntro);
  }

  // Every game starts with a practice round: the same game, with a hand showing each move
  // (js/games/guide.js). It never counts. Then the real game starts fresh.
  function showGame() {
    const body = shell('<div class="game-host"></div>', { game: true });
    const host = body.querySelector('.game-host');
    // ?debug&nopractice jumps straight to the real game (for testing only).
    const q = new URLSearchParams(location.search);
    if (q.has('debug') && q.has('nopractice')) return realGame(host);
    host.dataset.mode = 'practice';
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      cleanupGame?.();
      cleanupGame = null;
      ready(host);
    };
    cleanupGame = GAMES[stop.game](host, {
      character: { ...stop.character, buddy: buddyUrl(loc.id) },
      difficulty: 0,
      onSite,
      practice: true,
      onPracticeDone: () => done(),
      // A practice round that is played to the end also leads to the real game; it never counts.
      onFinish: () => done(),
    });
  }

  function ready(host) {
    host.dataset.mode = 'ready';
    host.innerHTML = `
      <div class="g g--ready">
        <p class="g__big">Je snapt het!</p>
        <p class="ready__sub">Dat was oefenen. Nu de echte game.</p>
        <img class="ready__buddy" src="${buddyUrl(loc.id)}" alt="">
        <button class="btn btn--action btn--play g__wide" data-real>Start de echte game</button>
      </div>`;
    host.querySelector('[data-real]').addEventListener('click', () => realGame(host));
  }

  function realGame(host) {
    host.dataset.mode = 'real';
    host.innerHTML = '';
    cleanupGame = GAMES[stop.game](host, {
      character: { ...stop.character, buddy: buddyUrl(loc.id) },
      difficulty: getDifficulty(),
      onSite,
      onFinish: (result) => {
        cleanupGame?.();
        cleanupGame = null;
        const outcome = onPlayed(loc, result, { onSite, gameId: stop.game });
        showReward(result, outcome);
      },
    });
  }

  function showReward(result, outcome) {
    const levelUp = outcome && outcome.levelAfter.index > outcome.levelBefore.index;
    const xpLine = !outcome
      ? ''
      : outcome.xpGained > 0
        ? `<div class="xp-gain"><b>+${outcome.xpGained} XP</b>${onSite ? '' : '<span>op afstand: halve XP</span>'}</div>`
        : '<div class="xp-gain xp-gain--none"><span>Geen extra XP. Je had hier al een betere score.</span></div>';
    const body = shell(`
      ${result ? `<div class="result"><b>${result.correct}/${result.total}</b><span>${escapeHtml(result.summary ?? 'goed')}</span></div>` : ''}
      ${xpLine}
      ${levelUp ? `<div class="level-up"><small>Level omhoog</small><strong>Level ${outcome.levelAfter.number}: ${outcome.levelAfter.name}</strong></div>` : ''}
      ${outcome?.newAchievements.length ? `<div class="unlocked">${outcome.newAchievements.map((a) => `<span class="badge"><b>${escapeHtml(a.name)}</b><small>${escapeHtml(a.text)}</small></span>`).join('')}</div>` : ''}
      <div class="secret">
        <small>Het geheim van ${stop.character.name}</small>
        <p>${escapeHtml(stop.secret)}</p>
      </div>
      <div class="stop-panel__actions">
        ${onSite && !collected
          ? '<button class="btn btn--action" data-go="collect">Stempel pakken</button>'
          : '<button class="btn btn--action" data-close>Terug naar de kaart</button>'}
        ${replay ? '<button class="btn" data-go="again">Nog een keer spelen</button>' : ''}
      </div>`, { locked: onSite && !collected });
    body.querySelector('[data-go="collect"]')?.addEventListener('click', () => {
      const target = loc;
      close();
      onCollect(target);
    });
    body.querySelector('[data-go="again"]')?.addEventListener('click', GAMES[stop.game] ? showGame : showIntro);
  }

  function open(location, { isCollected, isOnSite }) {
    cleanupGame?.();
    cleanupGame = null;
    loc = location;
    stop = STOPS[loc.id];
    collected = isCollected;
    onSite = isOnSite;
    showIntro();
  }

  function close() {
    if (!root.hidden && !root.classList.contains('is-leaving')) onClose();
    cleanupGame?.();
    cleanupGame = null;
    hide(root, { then: () => { root.innerHTML = ''; } });
  }

  // Tests only (?e2e): finish the running minigame with a fixed result, as if it was played.
  function skipGame() {
    if (!cleanupGame && !root.querySelector('.game-host')) return;
    cleanupGame?.();
    cleanupGame = null;
    document.querySelectorAll('.guide').forEach((g) => g.remove()); // a practice round's tips
    const result = { correct: 3, total: 3, summary: 'goed' };
    showReward(result, onPlayed(loc, result, { onSite, gameId: stop.game }));
  }

  return { open, close, skipGame };
}
