// A made-up slice of a payment app's memory, with card data left behind in it.
// The search is real: it reads the bytes, finds long digit runs and Luhn-checks them.
import { morph, glyphs } from '../dust.js';
import { luhn, random } from '../crypto.js';

export function memory(root, { animate }) {
  const box = root.querySelector('#bytes'), note = root.querySelector('#dump-note'), btn = root.querySelector('.go');
  const cols = innerWidth < 760 ? 8 : 16, size = cols * (cols === 8 ? 18 : 12);
  let mem, state = 0;

  function capture() {
    mem = new Uint8Array(size);
    const noise = random(size); for (let i = 0; i < size; i++) mem[i] = noise[i] % 3 ? noise[i] : 0;
    let at = 5; const put = (s, gap) => { for (const ch of s) mem[at++] = ch.charCodeAt(0); mem[at] = 0; at += gap; };
    put('amt=620000&cur=356', 9); put(';4111111111111111=2912201000000000?', 14); put('DEBUG pan=4111111111111111', 7); put('APPROVED', 6);
    draw(); note.textContent = 'Memory captured from the payment app after the sale.'; btn.textContent = 'Search for card numbers'; state = 0;
  }
  const show = v => v > 32 && v < 127 ? String.fromCharCode(v) : '·';
  function draw() {
    let h = '';
    for (let r = 0; r < size / cols; r++) {
      const row = [...mem.slice(r * cols, (r + 1) * cols)];
      h += `<div class="line"><span class="addr">${(0x7f3a2c00 + r * cols).toString(16)}</span><span class="hx">${row.map((v, i) => `<b data-i="${r * cols + i}">${v.toString(16).padStart(2, '0')}</b>`).join('')}</span><span class="tx">${row.map((v, i) => `<b data-i="${r * cols + i}">${show(v).replace('&', '&amp;').replace('<', '&lt;')}</b>`).join('')}</span></div>`;
    }
    box.style.setProperty('--n', cols); box.innerHTML = h;
  }
  const at = i => box.querySelectorAll(`[data-i="${i}"]`);
  function search() {
    const text = String.fromCharCode(...mem), hits = [], misses = [];
    for (const m of text.matchAll(/\d{13,19}/g)) (luhn(m[0]) ? hits : misses).push([m.index, m[0].length]);
    return { hits, misses, track: /;\d{13,19}=\d+\?/.test(text) };
  }
  const mark = (list, cls) => { for (const [s, n] of list) for (let i = s; i < s + n; i++) at(i).forEach(e => e.classList.add(cls)); };

  function find() {
    const { hits, misses, track } = search();
    mark(hits, 'hit'); mark(misses, 'miss');
    note.textContent = `Found ${hits.length} card numbers in the clear. ${misses.length} look-alike failed the Luhn check. ${track ? 'One hit is full track data, which must never be kept after authorization.' : ''}`;
    btn.textContent = 'Wipe after use'; state = 1;
  }
  async function wipe() {
    const { hits, misses } = search(), cells = [];
    for (const [s, n] of [...hits, ...misses]) for (let i = s - 1; i <= s + n; i++) { mem[i] = 0; cells.push(...at(i)); }
    const from = cells.flatMap(e => glyphs(e));
    cells.forEach(e => { e.className = 'wiped'; e.textContent = e.parentElement.className === 'hx' ? '00' : '·'; });
    if (animate) { cells.forEach(e => e.style.opacity = 0); await morph({ from, ms: 1500, blow: 190, order: 'burst', gap: 1.6 }); cells.forEach(e => e.style.opacity = ''); }
    const again = search().hits.length;
    note.textContent = `Searched all ${size} bytes again and found ${again || 'no'} card numbers. The software let go.`;
    btn.textContent = 'Capture memory again'; state = 2;
  }
  capture();
  return () => [find, wipe, capture][state]();
}
