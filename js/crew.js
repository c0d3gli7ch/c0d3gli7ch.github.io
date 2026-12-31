// The three agents: their cursors, their selection frames and their log.

const ROLES = {
  scope: { name: 'Scoper', color: 'var(--scope)', text: '#000' },
  build: { name: 'Builder', color: 'var(--build)', text: '#000' },
  review: { name: 'Reviewer', color: 'var(--review)', text: '#fff' },
};
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const wait = (ms, signal) => new Promise((ok, no) => {
  if (signal?.aborted) return no(signal.reason);
  const id = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(id); no(signal.reason); }, { once: true });
});

/** Runs fn(0..1) every frame for ms. */
export const tween = (ms, fn, signal) => new Promise((ok, no) => {
  const t0 = performance.now();
  const step = now => {
    if (signal?.aborted) return no(signal.reason);
    const p = clamp((now - t0) / ms, 0, 1);
    fn(p);
    p < 1 ? requestAnimationFrame(step) : ok();
  };
  requestAnimationFrame(step);
});

export function createCrew(layer, { onLog }) {
  const started = performance.now();
  const agents = {};
  for (const [id, r] of Object.entries(ROLES)) {
    const el = document.createElement('div');
    el.className = 'agent off';
    el.style.setProperty('--c', r.color); el.style.setProperty('--t', r.text);
    el.innerHTML = '<svg viewBox="0 0 26 28"><path d="M3 2 L22 13.5 L13 15.8 L8.6 24.5 Z"/></svg><span></span>';
    layer.append(el);
    agents[id] = { id, el, tag: el.lastChild, at: null, x: 0, y: 0, job: 0 };
  }

  const slot = id => () => {
    const r = document.querySelector(`.slots [data-slot="${id}"]`).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const place = a => {
    const w = a.tag.offsetWidth + 24;
    a.el.classList.toggle('flip', a.x + w > innerWidth);
    a.el.style.transform = `translate(${a.x}px,${a.y}px)`;
  };
  // Agents that are resting on something follow it when the page scrolls.
  addEventListener('scroll', () => { for (const a of Object.values(agents)) if (a.at) { [a.x, a.y] = a.at(); place(a); } }, { passive: true });

  function say(id, text, tag = text) {
    agents[id].tag.textContent = tag;
    onLog({ who: ROLES[id].name, id, text, at: (performance.now() - started) / 1000 });
  }

  /** Fly an agent to a point. `to` is a function, so moving targets still work. */
  async function fly(id, to, ms = 420, signal) {
    const a = agents[id], job = ++a.job;
    if (a.el.classList.contains('off')) { [a.x, a.y] = slot(id)(); place(a); a.el.classList.remove('off'); }
    a.at = null;
    const x0 = a.x, y0 = a.y, [x1, y1] = to(), bend = clamp(Math.hypot(x1 - x0, y1 - y0) * .16, 0, 90);
    await tween(ms, p => {
      if (a.job !== job) return;
      const [x, y] = to(), e = ease(p), arc = Math.sin(Math.PI * p) * bend;
      a.x = x0 + (x - x0) * e; a.y = y0 + (y - y0) * e - arc; place(a);
    }, signal);
    if (a.job === job) a.at = to;
  }

  async function home(id) {
    const a = agents[id]; a.tag.textContent = ROLES[id].name;
    try { await fly(id, slot(id), 520); } catch { /* replaced by a newer job */ }
    a.at = null; a.el.classList.add('off');
  }

  const corner = (el, fx, fy, pad = 0) => () => {
    const r = el.getBoundingClientRect();
    return [r.left - pad + (r.width + pad * 2) * fx, r.top - pad + (r.height + pad * 2) * fy];
  };

  /** Drag a selection frame open over an element. */
  async function frame(id, el, { ms = 420, pad = 6, onStep, linger = 160, signal } = {}) {
    const a = agents[id], f = document.createElement('div');
    f.className = 'frame'; f.style.setProperty('--c', ROLES[id].color);
    f.innerHTML = '<i></i><i></i><i></i><i></i>';
    let p = 0;
    const put = () => {
      const r = el.getBoundingClientRect();
      f.style.transform = `translate(${r.left - pad}px,${r.top - pad}px)`;
      f.style.width = (r.width + pad * 2) * p + 'px'; f.style.height = (r.height + pad * 2) * p + 'px';
    };
    const gone = () => { removeEventListener('scroll', put); f.style.opacity = 0; setTimeout(() => f.remove(), 260); };
    put(); layer.prepend(f); addEventListener('scroll', put, { passive: true });
    const job = ++a.job; a.at = null;
    [a.x, a.y] = corner(el, 0, 0, pad)(); place(a); a.el.classList.remove('off');
    try {
      await tween(ms, k => {
        p = ease(k); put(); onStep?.(p);
        if (a.job === job) { [a.x, a.y] = corner(el, p, p, pad)(); a.y = Math.min(a.y, innerHeight - 90); place(a); }
      }, signal);
      if (a.job === job) a.at = () => { const [x, y] = corner(el, 1, 1, pad)(); return [x, Math.min(y, innerHeight - 90)]; };
    } finally { setTimeout(gone, linger); }
  }

  /** Move to something and click it, visibly. */
  async function press(id, el, signal) {
    await fly(id, corner(el, .5, .55), 520, signal);
    const a = agents[id], arrow = a.el.firstChild;
    arrow.animate([{ transform: 'none' }, { transform: 'scale(.72)' }, { transform: 'none' }], 240);
    await wait(130, signal);
  }

  function hide() { for (const a of Object.values(agents)) { a.job++; a.at = null; a.el.classList.add('off'); } layer.querySelectorAll('.frame').forEach(f => f.remove()); }

  return { say, fly, home, frame, corner, press, hide };
}
