// A line is typed in Russian, then overtyped into English letter by letter.
// The English text stays in the page the whole time for screen readers.
import { tween, wait } from './crew.js';

// Where the finished English line breaks on this screen.
function linesOf(el) {
  const node = el.firstChild, text = node.data, range = document.createRange(), lines = [];
  let top = null;
  for (const m of text.matchAll(/\S+/g)) {
    range.setStart(node, m.index); range.setEnd(node, m.index + 1);
    const y = Math.round(range.getBoundingClientRect().top);
    if (top === null || Math.abs(y - top) > 4) { lines.push(m[0]); top = y; } else lines[lines.length - 1] += ' ' + m[0];
  }
  return lines;
}
// Split the Russian over the same number of lines, keeping the longest as short as possible.
function spread(text, n) {
  const words = text.split(' ');
  if (n >= words.length) return [...words, ...Array(n - words.length).fill('')];
  let best = null;
  const go = (from, left, acc) => {
    if (left === 1) { const all = [...acc, words.slice(from).join(' ')], w = Math.max(...all.map(l => l.length)); if (!best || w < best.w) best = { w, all }; return; }
    for (let i = from + 1; i <= words.length - left + 1; i++) go(i, left - 1, [...acc, words.slice(from, i).join(' ')]);
  };
  go(0, n, []);
  return best.all;
}

export async function retype(el, { en, ru, signal, type = 30, hold = 380, turn = 26 }) {
  el.textContent = en;
  const to = linesOf(el), from = spread(ru, to.length);
  const quiet = document.createElement('span'), show = document.createElement('span');
  quiet.className = 'en'; quiet.textContent = en;
  show.className = 'ty'; show.setAttribute('aria-hidden', 'true'); show.lang = 'ru';
  const rows = from.map(t => { const r = document.createElement('span'); r.textContent = t; show.append(r); return r; });
  el.classList.add('typing'); el.replaceChildren(quiet, show);
  // Russian runs longer, so it is set a little smaller where it would not fit, and grows as it turns.
  const room = el.clientWidth, widest = Math.max(...rows.map(r => r.offsetWidth)), small = Math.min(1, room / widest);
  show.style.fontSize = small + 'em';
  const caret = document.createElement('i');
  const put = (row, a, b) => { rows[row].replaceChildren(a, caret, b); };
  const at = (list, n) => { let i = 0; while (i < list.length - 1 && n > list[i].length) n -= list[i++].length; return [i, Math.min(n, list[i].length)]; };
  const total = l => l.reduce((n, x) => n + x.length, 0), nRu = total(from), nEn = total(to);
  try {
    rows.forEach(r => r.textContent = '');
    await tween(nRu * type, p => {
      const [row, k] = at(from, Math.ceil(p * nRu));
      rows.forEach((r, i) => { if (i < row) r.textContent = from[i]; });
      put(row, from[row].slice(0, k), '');
    }, signal);
    await wait(hold, signal);
    await tween(nEn * turn, p => {
      const [row, k] = at(to, Math.ceil(p * nEn));
      rows.forEach((r, i) => { if (i < row) r.textContent = to[i]; else if (i > row) r.textContent = from[i]; });
      put(row, to[row].slice(0, k), from[row].slice(Math.round(k / to[row].length * from[row].length)));
      show.style.fontSize = small + (1 - small) * p + 'em';
    }, signal);
    await wait(240, signal);
  } finally { el.classList.remove('typing'); el.textContent = en; }
}
