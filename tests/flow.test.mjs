import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS } from '../js/locations.js';
import { distanceM } from '../js/geo.js';
import { STEPS, newDemo, advance, isUnlocked, collectOnce, walkMs, save, load, reset } from '../js/demo/flow.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
const at = (step, base = newDemo(LOCATIONS, () => 0)) => ({ ...base, step });

test('steps run in the order of the spec', () => {
  assert.deepEqual(STEPS, ['notice', 'intro', 'rotate', 'zoomIn', 'zoomOut', 'stop1', 'profile', 'go', 'route', 'walk', 'stop2', 'end']);
});

test('spawn is the picked stop and the next stop is the nearest other one', () => {
  const s = newDemo(LOCATIONS, () => 0);
  const spawn = LOCATIONS[0];
  const nearest = LOCATIONS.filter((l) => l !== spawn).sort((a, b) => distanceM(spawn, a) - distanceM(spawn, b))[0];
  assert.equal(s.step, 'notice');
  assert.equal(s.spawnId, spawn.id);
  assert.equal(s.nextId, nearest.id);
  assert.deepEqual(s.stamps, {});
});

test('spawn covers the last stop too', () => {
  assert.equal(newDemo(LOCATIONS, () => 0.9999).spawnId, LOCATIONS.at(-1).id);
});

test('advance only moves on from the current step', () => {
  const s = at('notice');
  assert.equal(advance(s, 'rotate').step, 'notice');
  assert.equal(advance(s, 'notice').step, 'intro');
});

test('advancing twice from the same step moves once', () => {
  const once = advance(at('stop1'), 'stop1');
  assert.equal(once.step, 'profile');
  assert.equal(advance(once, 'stop1').step, 'profile');
});

test('the last step stays put', () => {
  assert.equal(advance(at('end'), 'end').step, 'end');
});

test('unlocks follow the spec table', () => {
  const s = newDemo(LOCATIONS, () => 0);
  const other = LOCATIONS.find((l) => l.id !== s.spawnId && l.id !== s.nextId).id;
  assert.equal(isUnlocked(at('intro', s), 'gestures'), false);
  assert.equal(isUnlocked(at('rotate', s), 'gestures'), true);
  assert.equal(isUnlocked(at('end', s), 'gestures'), true);
  assert.equal(isUnlocked(at('notice', s), 'settings'), true);
  assert.equal(isUnlocked(at('stop1', s), `stop:${s.spawnId}`), true);
  assert.equal(isUnlocked(at('profile', s), `stop:${s.spawnId}`), false);
  assert.equal(isUnlocked(at('stop1', s), `stop:${other}`), false);
  assert.equal(isUnlocked(at('stop1', s), 'profile'), false);
  assert.equal(isUnlocked(at('profile', s), 'profile'), true);
  assert.equal(isUnlocked(at('stop2', s), 'profile'), true);
  assert.equal(isUnlocked(at('profile', s), 'go'), false);
  assert.equal(isUnlocked(at('go', s), 'go'), true);
  assert.equal(isUnlocked(at('route', s), `route:${s.nextId}`), true);
  assert.equal(isUnlocked(at('go', s), `route:${s.nextId}`), false);
  assert.equal(isUnlocked(at('route', s), `route:${other}`), false);
  assert.equal(isUnlocked(at('stop2', s), `stop:${s.nextId}`), true);
  assert.equal(isUnlocked(at('walk', s), `stop:${s.nextId}`), false);
  assert.equal(isUnlocked(at('stop2', s), `stop:${other}`), false);
  assert.equal(isUnlocked(at('stop2', s), 'nonsense'), false);
});

test('a stamp and its XP count once per stop', () => {
  const s = at('stop1');
  const first = collectOnce(s, 'markthal', 150);
  assert.equal(first.added, true);
  assert.ok(first.state.stamps.markthal);
  const second = collectOnce(first.state, 'markthal', 150);
  assert.equal(second.added, false);
  assert.deepEqual(second.state.xpCounted, { markthal: 150 });
});

test('walks take walking pace, at least 3 s and at most 20 s', () => {
  assert.equal(walkMs(14), 10000);
  assert.equal(walkMs(100), 20000);
  assert.equal(walkMs(1), 3000);
});

test('saved progress comes back', () => {
  const storage = memory();
  const s = at('profile');
  save(s, storage);
  assert.deepEqual(load(storage), s);
});

test('a saved walk comes back arrived at stop 2', () => {
  const storage = memory();
  save(at('walk'), storage);
  assert.equal(load(storage).step, 'stop2');
});

test('unreadable storage gives no progress', () => {
  assert.equal(load(broken), null);
  save(at('go'), broken); // must not throw
  const storage = memory();
  storage.setItem('citiverse-demo.flow.v1', '{nope');
  assert.equal(load(storage), null);
});

test('reset forgets the progress', () => {
  const storage = memory();
  save(at('go'), storage);
  reset(storage);
  assert.equal(load(storage), null);
});
