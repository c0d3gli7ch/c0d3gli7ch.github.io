// Shows a value one character per cell, and turns one value into another
// through particles. Characters that stay the same stay exactly where they are.
import { morph, glyphs } from './dust.js';

export function cells(value, cls = '') {
  const d = document.createElement('div'); d.className = 'row ' + cls;
  for (const ch of value) {
    const b = document.createElement('b');
    if (ch === ' ') b.className = 'sp'; else if (ch !== '_') b.textContent = ch;   // _ leaves an empty cell
    d.append(b);
  }
  return d;
}
export const seen = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; };

export async function swap(box, value, { cls = '', animate = true, blow = 80, ms = 1200, gap = 1.7, signal } = {}) {
  const prev = box._now, next = cells(value, cls);
  box._now = next;
  if (!prev || !animate || !seen(box)) { box.replaceChildren(next); if (!prev && animate && seen(box)) next.classList.add('arrive'); return; }
  box.replaceChildren(prev, next);
  const same = prev.className === next.className && prev.children.length === next.children.length;
  const a = [...prev.children], b = [...next.children];
  const gone = a.filter((e, i) => !same || e.textContent !== b[i].textContent);
  const come = b.filter((e, i) => !same || e.textContent !== a[i].textContent);
  const from = gone.flatMap(e => glyphs(e)), to = come.flatMap(e => glyphs(e));
  prev.style.opacity = 0; for (const e of come) e.style.opacity = 0;
  // An empty cell has nothing to break apart, so its new character falls in from above.
  const src = from.length ? from : to.map(g => ({ ...g, y: g.y - 60, x: g.x + 30 }));
  if (src.length) await morph({ from: src, to: to.length ? to : null, ms: to.length ? ms : ms * 1.4, blow: to.length ? blow : blow * 1.9, order: 'burst', gap, signal });
  for (const e of come) e.style.opacity = '';
  prev.remove();
}
/** Sends the text inside some elements off as particles, then hides it. */
export async function scatter(els, { animate = true, blow = 170, ms = 1500 } = {}) {
  const from = els.flatMap(e => glyphs(e));
  for (const e of els) e.style.opacity = 0;
  if (animate && from.length) await morph({ from, ms, blow, order: 'burst', gap: 1.7 });
}
