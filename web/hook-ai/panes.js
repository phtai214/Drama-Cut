'use strict';
// On desktop each column scrolls on its own (see shell.css). Rebuilding the page must not
// throw the reader back to the top, unless they moved to another step, hook or idea.
const paneKeys = {
  '.controls': () => [step, state.h, state.a],
  '.stage': () => [step, state.h, state.a],
  '.scriptMain': () => [state.h],
  '.scriptDesk .ideaList': () => ['hooks'],
  '.pitchList': () => ['pitches'],
  '.pitchEdit': () => [state.film?.pitches?.[state.film.pitchIndex || 0]?.pitchId],
  '.storyCard': () => ['story'],
  '.episodeNav': () => ['episodes'],
  '.boardGrid': () => [state.tab],
};
const paneKey = (q) => [state.film?.id, ...paneKeys[q]()].join('|');
function panePositions() {
  const saved = {};
  for (const q of Object.keys(paneKeys)) {
    const el = $(q);
    if (el?.dataset.pane) saved[q] = { key: el.dataset.pane, top: el.scrollTop, left: el.scrollLeft };
  }
  return saved;
}
function restorePanes(saved) {
  for (const q of Object.keys(paneKeys)) {
    const el = $(q);
    if (!el) continue;
    el.dataset.pane = paneKey(q);
    const old = saved[q];
    if (old?.key !== el.dataset.pane) continue;
    el.scrollTop = old.top;
    el.scrollLeft = old.left;
  }
  for (const q of ['.pitchList [aria-pressed=true]', '.scriptDesk .focusCard']) reveal($(q));
}
// Moves the list only when the selected card is outside its visible part.
function reveal(el) {
  if (!el) return;
  const pane = el.parentElement,
    a = el.getBoundingClientRect(),
    b = pane.getBoundingClientRect();
  if (a.top < b.top) pane.scrollTop -= b.top - a.top;
  else if (a.bottom > b.bottom) pane.scrollTop += Math.min(a.bottom - b.bottom, a.top - b.top);
  if (a.left < b.left) pane.scrollLeft -= b.left - a.left;
  else if (a.right > b.right) pane.scrollLeft += Math.min(a.right - b.right, a.left - b.left);
}
function toTop() {
  scrollTo(0, 0);
}
