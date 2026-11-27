// What the demo has not unlocked yet is grey and does nothing: one attribute (data-locked) per
// control, and one click guard that swallows taps on it with a little wobble.

import { isUnlocked } from './flow.js';

function lock(el, locked) {
  if (!el) return;
  if (locked) {
    el.setAttribute('data-locked', '');
    el.setAttribute('aria-disabled', 'true');
  } else {
    el.removeAttribute('data-locked');
    el.removeAttribute('aria-disabled');
  }
}

// The control a stamp-book button belongs to.
function bookControl(button) {
  if (button.dataset.route !== undefined) return `route:${button.dataset.route}`;
  return `stop:${button.dataset.play ?? button.dataset.id}`;
}

export function applyLocks(state, { levelChip, bookToggle, book, gameMap }) {
  lock(levelChip, !isUnlocked(state, 'profile'));
  lock(bookToggle, !isUnlocked(state, 'go'));
  for (const button of book.querySelectorAll('[data-route], [data-play], [data-id]')) {
    lock(button, !isUnlocked(state, bookControl(button)));
  }
  gameMap.setGestures(isUnlocked(state, 'gestures'));
}

export const canTapStop = (state, id) => isUnlocked(state, `stop:${id}`);

export function installLockGuard(doc = document) {
  doc.addEventListener(
    'click',
    (e) => {
      const locked = e.target.closest?.('[data-locked]');
      if (!locked) return;
      e.preventDefault();
      e.stopPropagation();
      locked.classList.remove('is-wobble');
      void locked.offsetWidth; // restart the wobble
      locked.classList.add('is-wobble');
    },
    true,
  );
  doc.addEventListener('animationend', (e) => {
    if (e.animationName === 'locked-wobble') e.target.classList.remove('is-wobble');
  });
}
