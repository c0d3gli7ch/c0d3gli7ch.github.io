// The bench: twelve languages, one small program each.
import { PROGRAMS } from './programs.js';
import { morph, glyphs } from '../dust.js';
import { seen } from '../swap.js';

const safe = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Comments and quoted text are set apart; everything else is one colour.
function tint(code, mark) {
  const comment = { '#': '#.*', '--': '--.*', '//': '\\/\\/.*', ';': ';.*', '/*': '\\/\\*[\\s\\S]*?\\*\\/' }[mark];
  const re = new RegExp(`("(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*')|(${comment})`, 'g');
  let out = '', at = 0;
  for (const m of code.matchAll(re)) { out += safe(code.slice(at, m.index)) + `<span class="${m[1] ? 'str' : 'com'}">${safe(m[0])}</span>`; at = m.index + m[0].length; }
  return out + safe(code.slice(at));
}

export function code(root, { animate }) {
  const $ = s => root.querySelector(s), list = $('#langs'), src = $('#ed-code'), out = $('#ed-out');
  let html = '', group = '';
  PROGRAMS.forEach((p, i) => {
    if (p.group !== group) html += `${group ? '</div>' : ''}<div class="set"><h3>${group = p.group}</h3>`;
    html += `<button type="button" data-i="${i}"${p.name === 'Go' ? ' data-auto="Running the Go check"' : ''}><b>${p.name}</b><span>${p.job}</span></button>`;
  });
  list.innerHTML = html + '</div>';
  let stop = null;

  async function show(i, first) {
    const p = PROGRAMS[i], from = animate && !first && seen(src) ? [...glyphs(src), ...glyphs(out)] : [];
    for (const b of list.querySelectorAll('button')) b.setAttribute('aria-pressed', +b.dataset.i === i);
    $('#ed-job').textContent = p.job; $('#ed-file').textContent = p.file;
    const link = $('#ed-stop'); link.href = '#' + p.stop; link.textContent = 'See this stop';
    const lines = [...p.code.split('\n'), p.cmd, ...p.out.split('\n')];
    $('#editor').style.setProperty('--cols', Math.max(...lines.map(l => l.length))); $('#editor').style.setProperty('--rows', lines.length);
    src.innerHTML = tint(p.code, p.com);
    out.innerHTML = `<span class="cmd">${safe(p.cmd)}</span>\n${safe(p.out)}`;
    src.parentElement.scrollLeft = out.parentElement.scrollLeft = 0;
    if (!from.length) return;
    stop?.abort(); const run = stop = new AbortController();
    // Long lines can run past the panel's edge, so only what is visible takes part.
    const edge = $('#editor').getBoundingClientRect().right - 12, inside = l => l.filter(g => g.x + g.w < edge && g.y > 0 && g.y < innerHeight);
    src.style.opacity = out.style.opacity = 0;
    await morph({ from: inside(from), to: inside([...glyphs(src), ...glyphs(out)]), ms: 850, blow: 90, order: 'burst', gap: 1.5, signal: run.signal });
    if (stop === run) src.style.opacity = out.style.opacity = '';
  }
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(+b.dataset.i); });
  show(0, true);
  const go = PROGRAMS.findIndex(p => p.name === 'Go');
  return { target: () => list.querySelector(`[data-i="${go}"]`), run: () => show(go) };
}
