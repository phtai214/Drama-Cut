'use strict';
// Shows that something was used: the number rolls to its new value and flashes, with the amount beside it.
// One flash at a time per source. Changes that arrive meanwhile are joined into the next one.
const meterFlash = [null, null, null],
  meterNext = [null, null, null];
let heldCredit = null;
const rolling = () => meterFlash.some(Boolean);
const unitOf = (i) => (i === 2 ? ' cr' : '%');
function meterValue(i, m = meters[i]) {
  if (!m) return null;
  if (i === 2) return m.credits;
  return (m.rows?.find((r) => r.minutes === 300 || r.label?.endsWith('5 giờ')) || m.rows?.[0])?.left ?? m.percent;
}
// Higgsfield can report the old balance for a moment, so a known change is kept until it agrees.
function settledCredit(now) {
  const held = heldCredit;
  if (!held) return now;
  if (Date.now() > held.until || (held.up ? now >= held.left : now <= held.left)) {
    heldCredit = null;
    return now;
  }
  return held.left;
}
function moveCredit(change) {
  const from = meters[2]?.credits;
  if (from == null || !change) return 0;
  const left = Math.max(0, +(from + change).toFixed(6));
  heldCredit = { left, up: change > 0, until: Date.now() + 60000 };
  meters[2] = { ...meters[2], credits: left };
  flashMeter(2, { from, to: left });
  return Math.abs(change);
}
const spendCredit = (cost) => moveCredit(-(cost || 0));
const returnCredit = (cost) => moveCredit(cost || 0);
// Higgsfield already paid it back, so read the new balance and let the meter show the rise.
function creditReturned() {
  heldCredit = null;
  setTimeout(readUsage, 300);
  setTimeout(readUsage, 12000);
}
// The deduction is shown on the click with the listed price, then corrected when the real price is known.
function settleSpend(j, accepted) {
  const held = j.held || 0;
  delete j.held;
  if (!accepted) returnCredit(held);
  else if (j.price != null && Math.abs(j.price - held) > 1e-6) moveCredit(held - j.price);
}
// Compares two readings. A higher GPT or Gemini number is only a new time window, so it stays quiet.
function flashChanges(before) {
  for (const i of [0, 1, 2]) {
    const from = before[i],
      to = meterValue(i);
    if (from == null || to == null || from === to || (i < 2 && to > from)) continue;
    flashMeter(i, { from, to });
  }
}
// Digits are matched by place: whole numbers from the right, decimals from the left.
function digitPairs(from, to) {
  const [a, b] = [from, to].map((n) => money(n).split(',')),
    whole = b[0].padStart(a[0].length, ' '),
    before = a[0].padStart(whole.length, ' ');
  return [
    ...[...whole].map((c, i) => [before[i], c]),
    ...(b[1] ? [[',', ','], ...[...b[1]].map((c, i) => [a[1]?.[i] ?? '0', c])] : []),
  ].filter(([, c]) => c !== ' ');
}
function reel([old, now]) {
  if (!/\d/.test(now)) return '<span>' + now + '</span>';
  const start = /\d/.test(old) ? +old : 0,
    steps = 10 + ((start - now + 10) % 10);
  return (
    '<span class="reel"><i>' +
    Array.from({ length: steps + 1 }, (_, i) => '<b>' + ((start - i + 20) % 10) + '</b>').join('') +
    '</i></span>'
  );
}
function flashMeter(i, change) {
  if (meterFlash[i]) {
    const next = meterNext[i];
    meterNext[i] = { ...next, ...change, from: next?.from ?? change.from };
    return;
  }
  const cell = $('.energy .c' + i),
    digits = cell?.querySelector('.digits');
  if (!digits) return;
  const { from, to, text } = change,
    moved = from != null && to != null && from !== to,
    up = moved && to > from,
    chip = document.createElement('em');
  if (!moved && !text) return;
  meterFlash[i] = change;
  chip.className = 'spentChip';
  chip.setAttribute('role', 'status');
  chip.textContent = moved ? (up ? '+' : '−') + money(+Math.abs(to - from).toFixed(6)) + unitOf(i) : text;
  cell.append(chip);
  cell.classList.add('spending');
  cell.classList.toggle('gain', up);
  if (moved) rollDigits(digits, i, from, to);
  setTimeout(() => {
    const next = meterNext[i];
    meterFlash[i] = meterNext[i] = null;
    chip.remove();
    cell.classList.remove('spending', 'gain');
    redrawMeters();
    if (next) flashMeter(i, next);
  }, 2400);
}
function rollDigits(digits, i, from, to) {
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    line = document.createElement('span');
  line.className = 'reels';
  line.innerHTML = (still ? money(to) : digitPairs(from, to).map(reel).join('')) + unitOf(i);
  digits.firstChild.replaceWith(line);
  [...line.querySelectorAll('.reel > i')].forEach((strip, n) => {
    const end = 'translateY(' + (100 / strip.children.length - 100) + '%)';
    strip.style.transform = end;
    strip.animate?.([{ transform: 'none' }, { transform: end }], {
      duration: 620 + n * 70,
      easing: 'cubic-bezier(0.2, 0.7, 0.15, 1)',
    });
  });
}
