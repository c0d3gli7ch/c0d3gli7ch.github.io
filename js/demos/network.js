// Nine systems and the firewall rules between them. Scope is worked out from
// the rules: the card data environment, plus anything that can talk to it or
// handles card data.
const ZONES = [['Restaurant', ['guest', 'office', 'reader']], ['Provider’s cloud', ['web', 'gateway', 'jump']], ['Cardholder data environment', ['app', 'hsm', 'vault']]];
const NAMES = { guest: 'Guest phone', office: 'Office laptop', reader: 'Card reader', web: 'Menu website', gateway: 'Payment gateway', jump: 'Admin host', app: 'Payment app', hsm: 'HSM', vault: 'Card vault' };
const RULES = { guest: ['web'], office: ['web'], reader: ['gateway'], web: [], gateway: ['app'], jump: ['app', 'vault'], app: ['hsm', 'vault'], hsm: [], vault: [] };
const ALL = Object.keys(NAMES), CDE = ZONES[2][1], CARRIES = ['reader', 'gateway', ...CDE];
const NS = 'http://www.w3.org/2000/svg';

export function network(root, { animate }) {
  const host = root.querySelector('#net'), note = root.querySelector('#net-note'), count = root.querySelector('#net-count');
  let flat = false, picked = null, tall = null;
  const reach = id => flat ? ALL.filter(x => x !== id) : RULES[id];
  const inScope = id => flat || CARRIES.includes(id) || reach(id).some(x => CDE.includes(x));
  const list = a => a.map(x => NAMES[x]).join(', ').replace(/, ([^,]*)$/, ' and $1');

  function draw() {
    tall = host.clientWidth < 640;
    const W = tall ? 360 : 1200, H = tall ? 560 : 440, bw = tall ? 104 : 226, bh = tall ? 58 : 74, pos = {};
    let h = '';
    ZONES.forEach(([title, ids], z) => {
      const x = tall ? 0 : z * 420, y = tall ? z * 195 : 0, w = tall ? 360 : 360, hh = tall ? 170 : 440;
      h += `<rect class="zone" x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${hh - 2}"/><text class="zt" x="${x + (tall ? 14 : 24)}" y="${y + (tall ? 28 : 40)}">${title}</text>`;
      ids.forEach((id, i) => { pos[id] = tall ? [x + 14 + i * 114, y + 74] : [x + 67, y + 78 + i * 116]; });
      if (z) h += tall ? `<line class="wall" x1="0" x2="360" y1="${y - 12.5}" y2="${y - 12.5}"/>` : `<line class="wall" x1="${x - 30}" x2="${x - 30}" y1="0" y2="440"/>`;
    });
    h += '<g id="wires"></g>';
    for (const id of ALL) {
      const [x, y] = pos[id], words = NAMES[id].split(' ');
      const label = tall && words.length > 1 ? `<text x="${x + bw / 2}" y="${y + 25}">${words[0]}</text><text x="${x + bw / 2}" y="${y + 43}">${words.slice(1).join(' ')}</text>` : `<text x="${x + bw / 2}" y="${y + bh / 2 + 6}">${NAMES[id]}</text>`;
      h += `<g class="node" data-id="${id}" role="button" tabindex="0" aria-label="${NAMES[id]}"><rect x="${x}" y="${y}" width="${bw}" height="${bh}"/>${label}</g>`;
    }
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="${tall ? 'tall' : ''}">${h}</svg>`;
    host._pos = pos; host._b = [bw, bh];
    paint();
  }
  function wire(a, b, ok) {
    const [bw, bh] = host._b, [ax, ay] = host._pos[a], [bx, by] = host._pos[b], p = document.createElementNS(NS, 'path');
    const za = ZONES.findIndex(z => z[1].includes(a)), zb = ZONES.findIndex(z => z[1].includes(b));
    let d, end;
    if (za === zb) {   // neighbours in one zone: bow around the side
      if (tall) { const x1 = ax + bw / 2, x2 = bx + bw / 2; d = `M${x1} ${ay} C${x1} ${ay - 34} ${x2} ${ay - 34} ${x2} ${by}`; }
      else { const y1 = ay + bh / 2, y2 = by + bh / 2, x = ax + bw; d = `M${x} ${y1} C${x + 50} ${y1} ${x + 50} ${y2} ${x} ${y2}`; }
    } else if (tall) { const s = zb > za, x1 = ax + bw / 2, y1 = s ? ay + bh : ay, x2 = bx + bw / 2, y2 = s ? by : by + bh, m = s ? 40 : -40; d = `M${x1} ${y1} C${x1} ${y1 + m} ${x2} ${y2 - m} ${x2} ${y2}`; }
    else { const s = zb > za, x1 = s ? ax + bw : ax, y1 = ay + bh / 2, x2 = s ? bx : bx + bw, y2 = by + bh / 2, m = s ? 90 : -90; d = `M${x1} ${y1} C${x1 + m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}`; }
    p.setAttribute('d', d); p.setAttribute('class', ok ? 'ok' : 'no');
    host.querySelector('#wires').append(p);
    const len = p.getTotalLength();
    // A blocked line stops at the first firewall it meets.
    let stop = 1;
    if (!ok) { const w = tall ? (za < zb ? za + 1 : za) * 195 - 12.5 : (za < zb ? za + 1 : za) * 420 - 30; for (stop = 0; stop < 1; stop += .01) { const q = p.getPointAtLength(len * stop), v = tall ? q.y : q.x; if (za < zb ? v > w - 12 : v < w + 12) break; } }
    if (!ok) { const c = document.createElementNS(NS, 'path'), q = p.getPointAtLength(len * stop); c.setAttribute('d', `M${q.x - 5} ${q.y - 5}l10 10m0 -10l-10 10`); c.setAttribute('class', 'x'); host.querySelector('#wires').append(c); if (animate) c.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], 500); }
    p.style.strokeDasharray = `${len * stop} ${len}`;
    if (animate) p.animate([{ strokeDashoffset: len * stop }, { strokeDashoffset: 0 }], { duration: 480, easing: 'cubic-bezier(.3,.7,.2,1)' });
  }
  function paint() {
    const svg = host.querySelector('svg'); svg.classList.toggle('flat', flat);
    for (const g of host.querySelectorAll('.node')) { g.classList.toggle('in', inScope(g.dataset.id)); g.classList.toggle('on', g.dataset.id === picked); g.setAttribute('aria-pressed', g.dataset.id === picked); }
    count.textContent = `${ALL.filter(inScope).length} of ${ALL.length}`;
    host.querySelector('#wires').innerHTML = '';
    if (!picked) return;
    const can = reach(picked), cannot = ALL.filter(x => x !== picked && !can.includes(x));
    can.forEach(x => wire(picked, x, true));
    // Blocked attempts are drawn only towards other zones, where a firewall stands in the way.
    const zone = ZONES.find(z => z[1].includes(picked))[1];
    cannot.filter(x => !zone.includes(x)).forEach(x => wire(picked, x, false));
    note.textContent = flat ? `${NAMES[picked]} can reach every other system, the card vault included.` : can.length ? `${NAMES[picked]} can reach the ${list(can).toLowerCase().replace('hsm', 'HSM')} and nothing else.` : `${NAMES[picked]} cannot start a connection to anything.`;
  }
  const pick = id => { picked = id; paint(); };
  host.addEventListener('click', e => { const g = e.target.closest('.node'); if (g) pick(g.dataset.id); });
  host.addEventListener('keydown', e => { const g = e.target.closest('.node'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(g.dataset.id); } });
  for (const b of root.querySelectorAll('[data-net]')) b.addEventListener('click', () => {
    flat = b.dataset.net === 'flat';
    for (const x of root.querySelectorAll('[data-net]')) x.setAttribute('aria-pressed', x === b);
    if (!picked) note.textContent = flat ? 'With no segmentation, the whole network is in scope.' : 'Pick any system to see what it can reach.';
    paint();
  });
  draw(); new ResizeObserver(() => { if (host.clientWidth && host.clientWidth < 640 !== tall) draw(); }).observe(host);
  return { target: () => host.querySelector('[data-id="guest"]'), run: () => pick('guest') };
}
