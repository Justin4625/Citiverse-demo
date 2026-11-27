// The demo's state: which step you are on, where you started, which stop comes next, and what you
// have collected. Pure functions, so the order and the unlocks can be tested without a browser.

import { distanceM } from '../geo.js';

export const STEPS = ['notice', 'intro', 'rotate', 'zoomIn', 'zoomOut', 'stop1', 'profile', 'go', 'route', 'walk', 'stop2', 'end'];

const KEY = 'citiverse-demo.flow.v1';
const WALK_M_PER_S = 1.4; // normal walking pace
const WALK_MIN_MS = 3000;
const WALK_MAX_MS = 20000;

const reached = (state, step) => STEPS.indexOf(state.step) >= STEPS.indexOf(step);

// A random stop to start at, and the stop nearest to it as the second one.
export function newDemo(locations, rand = Math.random) {
  const spawn = locations[Math.min(locations.length - 1, Math.floor(rand() * locations.length))];
  const next = locations
    .filter((loc) => loc !== spawn)
    .sort((a, b) => distanceM(spawn, a) - distanceM(spawn, b))[0];
  return { step: STEPS[0], spawnId: spawn.id, nextId: next.id, stamps: {}, xpCounted: {} };
}

// Moves to the step after `from`, only when that is the current step (so a double tap moves once).
export function advance(state, from) {
  if (state.step !== from) return state;
  const next = STEPS[STEPS.indexOf(from) + 1];
  return next ? { ...state, step: next } : state;
}

// Controls: 'gestures', 'settings', 'profile', 'go', 'stop:<id>', 'route:<id>'.
export function isUnlocked(state, control) {
  if (control === 'settings') return true;
  if (control === 'gestures') return reached(state, 'rotate');
  if (control === 'profile') return reached(state, 'profile');
  if (control === 'go') return reached(state, 'go');
  if (control === `stop:${state.spawnId}`) return state.step === 'stop1';
  if (control === `stop:${state.nextId}`) return state.step === 'stop2';
  if (control === `route:${state.nextId}`) return state.step === 'route';
  return false;
}

// Records a stop's stamp and XP once; `added` is false when it was already there.
export function collectOnce(state, id, xp) {
  if (state.stamps[id]) return { state, added: false };
  return {
    state: { ...state, stamps: { ...state.stamps, [id]: Date.now() }, xpCounted: { ...state.xpCounted, [id]: xp } },
    added: true,
  };
}

export function walkMs(metres) {
  return Math.max(WALK_MIN_MS, Math.min((metres / WALK_M_PER_S) * 1000, WALK_MAX_MS));
}

export function save(state, storage) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {}
}

// A walk that was cut off by a refresh counts as arrived.
export function load(storage) {
  try {
    const state = JSON.parse(storage.getItem(KEY));
    if (!state || !STEPS.includes(state.step)) return null;
    return state.step === 'walk' ? { ...state, step: 'stop2' } : state;
  } catch {
    return null;
  }
}

export function reset(storage) {
  try {
    storage.removeItem(KEY);
  } catch {}
}
