import { createLiquid } from './liquid.js';
import { initDust, morph, glyphs, scrubber } from './dust.js';
import { createCrew, wait, tween } from './crew.js';
import { paint } from './text.js';
import { retype } from './retype.js';
import { ready as canEncrypt } from './crypto.js';
import { pin } from './demos/pin.js';
import { memory } from './demos/memory.js';
import { network } from './demos/network.js';
import { card } from './demos/card.js';
import { keys } from './demos/keys.js';
import { ledger } from './demos/ledger.js';
import { privacy } from './demos/privacy.js';
import { vendors } from './demos/vendors.js';
import { code } from './demos/code.js';

// What changes when the page is rebuilt for someone else. Every fact is the
// same; the opening line, the order and the background fields are not.
// `leads` replaces a section's opening sentence where the new order needs it.
const VERSIONS = {
  payments: {
    name: 'a payments team',
    note: 'Followed the payment in order',
    line: 'I assess card payments from the PIN pad to the audit report, and I came to it from offensive security.',
    order: ['receipt', 'pin', 'software', 'network', 'card-data', 'keys-lab', 'ledger', 'privacy', 'offense', 'vendors', 'frameworks', 'clients', 'toolkit', 'credentials'],
    fields: ['black', 'mint', 'white', 'black', 'mint', 'white', 'mint', 'white', 'black', 'mint', 'white', 'mint', 'white', 'mint', 'black'],
  },
  recruiter: {
    name: 'a recruiter',
    note: 'Put the client work first',
    line: 'I assess payment systems with an attacker’s eye, across cryptography, networks, cloud and software, and I automate the work in Python.',
    order: ['clients', 'credentials', 'toolkit', 'receipt', 'pin', 'software', 'network', 'card-data', 'keys-lab', 'ledger', 'privacy', 'offense', 'vendors', 'frameworks'],
    fields: ['white', 'mint', 'white', 'black', 'mint', 'white', 'black', 'mint', 'white', 'mint', 'white', 'black', 'mint', 'white', 'black'],
    leads: { toolkit: 'Twelve languages, with one small job in each. The jobs come from the story below, a dinner paid by card. Pick one to see the code and what it printed.', receipt: 'Here is what the rest looks like on a single payment. The waiter brings a card reader to the table. On its way to the bank the payment passes through every stop on this receipt, and each one is a skill I work with.' },
  },
  security: {
    name: 'a security team',
    note: 'Started from the way in',
    line: 'I hold the OSCP and rank in the top 1% on TryHackMe. Now I assess payment systems the way an attacker would read them.',
    order: ['receipt', 'offense', 'network', 'software', 'card-data', 'keys-lab', 'pin', 'ledger', 'privacy', 'vendors', 'frameworks', 'clients', 'toolkit', 'credentials'],
    fields: ['black', 'black', 'mint', 'white', 'mint', 'white', 'mint', 'white', 'mint', 'white', 'mint', 'white', 'mint', 'white', 'black'],
    leads: {
      offense: 'Before the reader even lights up, someone is looking for a way into this dinner. I learned to look from that side first: independent security research since December 2019.',
      network: 'The easiest place to start is a network the reader shares with guest Wi-Fi, office laptops and somebody’s cloud. What can reach it?',
      pin: 'The most valuable thing on the table is four digits long. From the first key press, that PIN must never exist in readable form outside protected hardware.',
    },
  },
};
const HIDDEN_NAME = ['c0d3', '.0x'];
const HIDDEN_LINE = 'OSCP. Top 1% on TryHackMe, top 1,000 on HackTheBox, Bugcrowd Hall of Fame.';
const REQUEST = 'Build a portfolio for Nitin Tiwari from his resume';
const REQUEST_RU = 'Собери портфолио для Нитина Тивари по его резюме';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, live = root.classList.contains('live');
const hero = $('#top'), name = $('#name'), line = $('#statement'), ask = $('#ask'), cue = $('#cue'), links = $('.links'), prompt = $('#prompt');
const main = $('#main'), foot = $('#contact'), skip = $('#skip');

/* ---------- Dock: plan and log ---------- */
const TICK = '<svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5"/><path d="M2 7.5 5.5 11 12 3"/></svg>';
const sections = () => [...main.children, foot];
const inStory = s => { const all = sections(); return all.indexOf(s) >= all.findIndex(x => x.id === 'receipt'); };
function drawPlan() {
  $('#plan').innerHTML = sections().map(s => `<a href="#${s.id}" class="${s.dataset.done ? 'ok' : ''}">${TICK}${s.dataset.title}</a>`).join('');
  $('#ticks').innerHTML = sections().map(s => `<i data-for-id="${s.id}" class="${s.dataset.done ? 'ok' : ''}"></i>`).join('');
  // The receipt lists the stops in whatever order they come.
  $('#slip-lines').innerHTML = sections().filter(s => s.dataset.item && inStory(s)).map(s => `<li><a href="#${s.id}"><span>${s.dataset.item}</span><b>${s.dataset.skill}</b></a></li>`).join('');
}
const list = $('#log-list'), nowText = $('#now-text'), log = $('#log'), now = $('#now');
function onLog({ who, id, text, at }) {
  nowText.textContent = text;
  for (const d of $$('.slots i')) d.classList.toggle('on', d.dataset.slot === id);
  const li = document.createElement('li');
  li.dataset.slot = id;
  li.innerHTML = `<time>${Math.floor(at / 60)}:${String(Math.floor(at % 60)).padStart(2, '0')}</time><b>${who}</b><span></span>`;
  li.lastChild.textContent = text;
  list.append(li); list.scrollTop = list.scrollHeight;
}
now.addEventListener('click', () => { log.hidden = !log.hidden; now.setAttribute('aria-expanded', !log.hidden); list.scrollTop = list.scrollHeight; });
addEventListener('keydown', e => { if (e.key === 'Escape' && !log.hidden) { log.hidden = true; now.setAttribute('aria-expanded', false); now.focus(); } });
log.addEventListener('click', e => { if (e.target.closest('a')) { log.hidden = true; now.setAttribute('aria-expanded', false); } });

const crew = createCrew($('#crew'), { onLog });
const dusty = live && initDust($('#dust'));

/* ---------- Demos ---------- */
const DEMOS = { pin, software: memory, network, 'card-data': card, 'keys-lab': keys, ledger, privacy, vendors, toolkit: code };
const demos = {}, touched = new Set();
for (const [id, make] of Object.entries(DEMOS)) {
  const sec = document.getElementById(id);
  sec.addEventListener('pointerdown', e => { if (e.target.closest('button,.node')) touched.add(id); });
  sec.addEventListener('keydown', () => touched.add(id));
  if (!canEncrypt && !['network', 'privacy', 'vendors', 'toolkit'].includes(id)) continue;   // needs https
  const d = make(sec, { animate: dusty, crew });
  if (!d) continue;
  demos[id] = typeof d === 'function' ? { target: () => $('.go', sec), run: d } : d;
  if (typeof d !== 'function') continue;
  let busy = false;
  $('.go', sec).addEventListener('click', async () => { if (busy) return; busy = true; try { await d(); } finally { busy = false; } });
  demos[id].run = async () => { if (busy) return; busy = true; try { await d(); } finally { busy = false; } };
}

/* ---------- Liquid ---------- */
let liquid = null;
const box = el => { const r = el.getBoundingClientRect(), h = hero.getBoundingClientRect(); return [r.left - h.left, r.top - h.top, r.width, r.height]; };

function layout(W, H) {
  if (W < 700 || W < H) {
    const s = Math.min(W * 1.12, H * .72), x = W - s * .86, y = H - 130 - s * .76;
    return { figure: [x, y, s, s], pool: [[x + s * .5, y + s * .3, s * .17], [x + s * .52, y + s * .52, s * .22], [x + s * .42, y + s * .74, s * .2], [x + s * .68, y + s * .7, s * .2], [x + s * .3, y + s * .9, s * .17], [x + s * .6, y + s * .92, s * .22], [x + s * .8, y + s * .95, s * .16]] };
  }
  const s = Math.min(H * 1.02, W * .62), x = W - s * .95, y = H - s;
  return { figure: [x, y, s, s], pool: [[x + s * .47, y + s * .17, s * .19], [x + s * .36, y + s * .36, s * .16], [x + s * .57, y + s * .42, s * .22], [x + s * .77, y + s * .52, s * .15], [x + s * .42, y + s * .74, s * .22], [x + s * .75, y + s * .8, s * .2], [x + s * .56, y + s * .97, s * .24]] };
}
// The hidden layer repeats the hero's layout with the old handle in it.
function drawHidden(ctx) {
  const st = getComputedStyle(name), spans = $$('span', name), h = hero.getBoundingClientRect();
  const size = parseFloat(st.fontSize);
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
  spans.forEach((sp, i) => {
    const g = glyphs(sp)[0]; if (!g) return;
    let x = g.x;
    ctx.font = g.font;
    for (const ch of HIDDEN_NAME[i]) { paint(ctx, [{ ...g, ch, x }], -h.left, -h.top, '#fff'); x += ctx.measureText(ch).width - size * .036; }
  });
  const ls = getComputedStyle(line), [x, y, w] = box(line), fs = parseFloat(ls.fontSize), lh = parseFloat(ls.lineHeight);
  ctx.font = `600 ${fs}px "Mona Sans"`;
  let row = '', n = 0;
  for (const word of [...HIDDEN_LINE.split(' '), null]) {
    const next = row ? row + ' ' + word : word;
    if (word === null || ctx.measureText(next).width > w) { ctx.fillText(row, x, y + lh * n++ + lh * .78); row = word; } else row = next;
  }
}
const portrait = fetch('assets/figure.jpg').then(r => r.blob()).then(createImageBitmap).catch(() => null);

let lastMove = null, moved = false;
function onMove(e) {
  if (!liquid) return;
  const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (y > -40 && y < r.height + 40 && lastMove && performance.now() - lastMove.t < 120) liquid.stir(x, y, x - lastMove.x, y - lastMove.y);
  if (e.isTrusted) moved = true;
  lastMove = { x, y, t: performance.now() };
}
// Shows the effect once by itself; on touch screens this is how most people meet it.
async function demo(signal) {
  const [x, y, w, h] = box(name), size = innerWidth < 700 ? 1.2 : .8;
  let px = x, py = y + h * .2;
  await tween(1900, p => {
    if (moved) return;
    const nx = x + w * (1.05 * p), ny = y + h * (.5 + .36 * Math.sin(p * 9));
    liquid?.stir(nx, ny, nx - px, ny - py, size); px = nx; py = ny;
  }, signal).catch(() => {});
}

/* ---------- Building parts as they come into view ---------- */
const queue = [];
let working = false, paused = true, run = new AbortController();
const setWire = p => { p.classList.add('wire'); if ([...p.childNodes].some(n => n.nodeType === 3 && n.data.trim())) p.classList.add('txt'); delete p.dataset.built; };
function finish(p) {
  p.classList.remove('wire', 'txt'); p.style.clipPath = ''; p.dataset.built = 1;
}
const viewer = live && new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting && !e.target.dataset.built && !queue.includes(e.target)) queue.push(e.target);
  work();
}, { rootMargin: '0px 0px -14% 0px', threshold: .05 });

const onScreen = el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

async function buildPart(p) {
  const h2 = p.matches('h2') ? p : $('h2', p);
  const ms = Math.max(220, 640 / Math.max(1, queue.length * .6));
  await crew.fly('build', crew.corner(p, 0, 0, 6), Math.min(ms * .7, 260), run.signal);
  p.classList.remove('wire', 'txt');
  // Some headings are typed in Russian first. The builder carries on meanwhile.
  if (h2?.dataset.ru) retype(h2, { en: h2.textContent, ru: h2.dataset.ru, signal: run.signal }).catch(() => {});
  else if (h2) { h2.style.minHeight = h2.offsetHeight + 'px'; h2.classList.add('widen'); setTimeout(() => { h2.classList.remove('widen'); h2.style.minHeight = ''; }, 640); }
  await crew.frame('build', p, {
    ms, signal: run.signal, onStep: k => {
      const left = 100 - k * 100;
      p.style.clipPath = `inset(-8px calc(${left}% - 8px) calc(${left}% - 8px) -8px)`;
    },
  });
}

async function work() {
  if (working || paused) return;
  working = true;
  let sec = null;
  while (queue.length && !paused) {
    queue.sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    const p = queue.shift();
    if (p.dataset.built) continue;
    const s = p.closest('section,footer');
    if (onScreen(p)) {
      if (!s.dataset.said) crew.say('build', s === foot ? 'Placing the contact details' : `Building: ${s.dataset.title}`);
      sec = s; s.dataset.said = 1;
      try { await buildPart(p); } catch { /* skipped */ }
    }
    finish(p);
    if (demos[s.id]) tryDemo(s.id);
    // Anything already scrolled past is finished without a show.
    for (const q of $$('[data-part]:not([data-built])', s)) if (q.getBoundingClientRect().bottom < 0) finish(q);
    if (!$('[data-part]:not([data-built])', s) && !s.dataset.done) review(s);
  }
  working = false;
  if (sec) setTimeout(() => { if (!working) crew.home('build'); }, 500);
}

function tick(s, stamp = true) {
  s.dataset.done = 1;
  $(`#plan a[href="#${s.id}"]`)?.classList.add('ok'); $(`#ticks [data-for-id="${s.id}"]`)?.classList.add('ok');
  if (stamp && s !== foot && !$('.stamp', s)) {
    const t = document.createElement('p'); t.className = 'stamp';
    t.innerHTML = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7.5 5.5 11 12 3"/></svg>In place';
    s.append(t);
  }
}
let reviewing = Promise.resolve();
// The reviewer tries each demo once when it comes into view, unless the visitor got there first.
const inView = el => { const r = el.getBoundingClientRect(); return r.top > 50 && r.bottom < innerHeight - 60; };
function tryDemo(id) {
  const s = document.getElementById(id), d = demos[id], say = $('[data-auto]', s);
  const ok = () => d && say && !paused && !touched.has(id) && d.target().closest('[data-part]').dataset.built && inView(d.target());
  if (!live || !ok()) return;
  reviewing = reviewing.then(async () => {
    if (!ok()) return;
    touched.add(id);
    crew.say('review', say.dataset.auto);
    try {
      await crew.press('review', d.target(), run.signal);
      await Promise.race([d.run(), wait(5000, run.signal)]);
      await wait(350, run.signal);
    } catch { /* skipped */ }
    crew.home('review');
  });
}
const demoView = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && tryDemo(e.target._demo)), { rootMargin: '-50px 0px -60px 0px', threshold: 1 });
const review = s => reviewing = reviewing.then(async () => {
  if (s.dataset.done || paused) return;
  s.dataset.done = 1;
  if (onScreen(s)) {
    const r = () => { const b = s.getBoundingClientRect(); return [b.right - Math.min(150, b.width * .3), Math.max(70, b.top + 30)]; };
    try { await crew.fly('review', r, 420, run.signal); } catch { /* skipped */ }
  }
  crew.say('review', `${s.dataset.title}: in place`, 'In place');
  tick(s);
  setTimeout(() => crew.home('review'), 700);
});

/* ---------- Opening build and rebuilds ---------- */
const scrub = dusty ? scrubber(name) : null;
let nameEnd = 1;
function captureName() {
  if (!scrub) return;
  nameEnd = Math.max(200, (name.getBoundingClientRect().bottom + scrollY) * .92);
  scrub.capture(); onScroll();
}
function onScroll() { scrub?.ready && scrub.set(Math.min(1, Math.max(0, (scrollY - 24) / nameEnd))); }
addEventListener('scroll', onScroll, { passive: true });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!paused) captureName(); }, 200); });

function streamWords(el) {
  const words = el.textContent.split(' ');
  el.innerHTML = words.map(w => `<span style="opacity:0">${w}</span>`).join(' ');
  const spans = [...el.children];
  return { step: p => spans.forEach((s, i) => { s.style.opacity = i < p * spans.length ? 1 : 0; }), end: () => { el.textContent = words.join(' '); } };
}
const upper = [name, line, cue, links, ask];
const settle = () => { prompt.textContent = ''; for (const e of upper) { e.style.opacity = ''; e.style.maskImage = e.style.webkitMaskImage = ''; } if (line.children.length) line.textContent = VERSIONS[current].line; };

let current = 'payments';
function arrange(id) {
  current = id; const v = VERSIONS[id];
  line.textContent = v.line;
  for (const s of $$('main > section')) { const p = $('.lead', s); if (!p) continue; s._lead ??= p.textContent; p.textContent = v.leads?.[s.id] ?? s._lead; }
  v.order.forEach(s => main.append(document.getElementById(s)));
  sections().forEach((s, i) => { s.classList.remove('white', 'mint', 'black'); s.classList.add(v.fields[i]); });
  for (const b of $$('[data-for]')) b.setAttribute('aria-pressed', b.dataset.for === id);
}
function unbuild() {
  for (const s of sections()) { delete s.dataset.done; delete s.dataset.said; $('.stamp', s)?.remove(); }
  queue.length = 0; demoView.disconnect();
  for (const p of $$('[data-part]')) { setWire(p); viewer.unobserve(p); }
  drawPlan();
}
function start() {
  paused = false; skip.hidden = true;
  if (run.signal.aborted) run = new AbortController();   // a skipped opening must not skip the sections
  for (const p of $$('[data-part]')) viewer.observe(p);
  captureName(); follow();
  for (const [id, d] of Object.entries(demos)) { const t = d.target?.(); if (t && $('[data-auto]', document.getElementById(id))) { t._demo = id; demoView.observe(t); } }
}

// Shared second half of both builds: the builder dresses the hero, the reviewer signs it off.
async function dressHero(signal, { stream }) {
  crew.say('build', 'Setting the opening line');
  await crew.fly('build', crew.corner(line, 0, 0, 8), 300, signal);
  if (stream) {
    const s = streamWords(line); line.style.opacity = '';
    try { await crew.frame('build', line, { ms: 720, pad: 8, signal, onStep: s.step }); } finally { s.end(); }
    links.style.opacity = ''; cue.style.opacity = '';
    await crew.fly('build', crew.corner(ask, 0, 0), 240, signal);
    ask.style.opacity = ''; ask.style.clipPath = 'inset(0 100% 100% 0)';
    try { await crew.frame('build', ask, { ms: 380, pad: 0, signal, onStep: k => { ask.style.clipPath = `inset(0 ${100 - k * 100}% ${100 - k * 100}% 0)`; } }); } finally { ask.style.clipPath = ''; }
  } else await crew.frame('build', line, { ms: 420, pad: 8, signal });
  crew.home('build');
  crew.say('review', 'Checking the opening line', 'Checking against the resume');
  await crew.fly('review', crew.corner(line, .62, 1.05), 520, signal);
  await wait(420, signal);
  crew.say('review', 'The opening is in place', 'In place');
  setTimeout(() => crew.home('review'), 700);
}

async function opening() {
  run = new AbortController(); const { signal } = run;
  paused = true; skip.hidden = false; moved = false;
  liquid?.drain(); scrub?.release();
  for (const e of upper) e.style.opacity = 0;
  hero.classList.add('ready');
  try {
    crew.say('scope', 'Reading the request');
    setTimeout(() => { if (!signal.aborted) crew.say('scope', 'Translating it from Russian'); }, 1500);
    await retype(prompt, { en: REQUEST, ru: REQUEST_RU, signal, type: 24, hold: 420, turn: 20 });
    crew.fly('scope', crew.corner(prompt, .74, .9), 480, signal).catch(() => {});
    await wait(320, signal);
    crew.say('scope', `Planned ${sections().length} sections for ${VERSIONS[current].name}`, `${sections().length} sections planned`);
    await wait(420, signal);
    if (dusty) {
      crew.say('build', 'Turning the request into the name', 'Building the name');
      crew.fly('build', crew.corner(name, 1.02, .6), 700, signal).catch(() => {});
      setTimeout(() => { if (!signal.aborted) liquid?.pour(1); }, 700);
      setTimeout(() => crew.home('scope'), 500);
      await morph({ from: glyphs(prompt), to: glyphs(name), src: prompt, dst: name, ms: 1700, blow: 130, gap: 3, signal });
      if (signal.aborted) throw signal.reason;
    } else { liquid?.pour(1); name.style.opacity = ''; crew.home('scope'); }
    prompt.textContent = ''; prompt.style.opacity = '';
    await dressHero(signal, { stream: true });
    demo(signal);
    nowText.textContent = matchMedia('(hover:hover)').matches ? 'Move your cursor over the name' : 'Drag a finger over the name';
  } catch { crew.hide(); nowText.textContent = 'Page built'; }
  settle(); prompt.style.opacity = ''; liquid?.pour(1);
  start();
}

let rebuilding = false;
async function rebuild(id) {
  if (rebuilding || id === current) return;
  if (!live) { arrange(id); drawPlan(); sections().forEach(s => tick(s, false)); scrollTo(0, 0); return; }
  rebuilding = true;
  run.abort(); await wait(30);
  run = new AbortController(); const { signal } = run;
  paused = true; skip.hidden = false; crew.hide();
  crew.say('scope', `Re-planning for ${VERSIONS[id].name}`);
  // Everything on screen comes apart.
  const from = [hero, ...sections()].filter(onScreen).flatMap(s => glyphs(s)).filter(g => g.y > -20 && g.y < innerHeight && !ask.contains(document.elementFromPoint(g.x, g.y)));
  root.classList.add('blank'); liquid?.drain(); scrub?.release();
  arrange(id); unbuild(); scrollTo({ top: 0, behavior: 'instant' });
  liquid?.repaintText();
  try {
    setTimeout(() => { if (!signal.aborted) liquid?.pour(1); }, 900);
    crew.fly('scope', crew.corner(name, .9, .4), 800, signal).catch(() => {});
    if (dusty) await morph({ from, to: [...glyphs(name), ...glyphs(line)], ms: 1900, blow: 230, order: 'burst', gap: 3, signal });
    if (signal.aborted) throw signal.reason;
    root.classList.remove('blank'); crew.home('scope');
    crew.say('scope', VERSIONS[id].note);
    await dressHero(signal, { stream: false });
  } catch { crew.hide(); }
  root.classList.remove('blank'); settle(); liquid?.pour(1);
  rebuilding = false; start();
}

/* ---------- Start ---------- */
for (const b of $$('[data-for]')) b.addEventListener('click', () => rebuild(b.dataset.for));
skip.addEventListener('click', () => run.abort());
for (const nav of [$('#plan'), $('#receipt')]) nav.addEventListener('click', () => { if (paused && !rebuilding) run.abort(); });
$('#replay').addEventListener('click', () => { if (rebuilding || !live) return; log.hidden = true; now.setAttribute('aria-expanded', false); run.abort(); scrollTo({ top: 0, behavior: 'instant' }); setTimeout(() => { unbuild(); opening(); }, 60); });
// Scrolling or pressing Escape during the opening skips it.
const leave = e => { if (paused && !rebuilding && (e.type !== 'keydown' || e.key === 'Escape' || e.key === 'Tab')) run.abort(); };
addEventListener('wheel', leave, { passive: true }); addEventListener('touchmove', leave, { passive: true }); addEventListener('keydown', leave);
addEventListener('pointermove', onMove, { passive: true });

/* ---------- The strip: what the payment is right now ---------- */
const strip = $('#strip'), form = $('b', strip);
let shown = null, turn = null;
function follow() {
  const y = innerHeight * .45;
  const s = scrollY < innerHeight * .5 ? null : sections().find(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom > y; });
  const next = s && inStory(s) ? s.dataset.form ?? null : null;
  strip.classList.toggle('up', !next || paused);
  if (!next || next === shown || paused) return;
  const first = shown === null || !dusty; shown = next;
  turn?.abort(); turn = new AbortController();
  const from = first ? [] : glyphs(form);
  form.textContent = next; form.style.opacity = '';
  if (from.length) morph({ from, to: glyphs(form), dst: form, ms: 1000, blow: 60, order: 'burst', gap: 1.5, signal: turn.signal });
}
addEventListener('scroll', follow, { passive: true });

drawPlan();

const FACES = [['expanded 800 40px "Mona Sans"'], ['500 20px "Mona Sans"'], ['500 40px "Hubot Sans"'], ['500 40px "Hubot Sans"', 'Ж'], ['750 40px "Mona Sans"', 'Ж']];
const fonts = Promise.race([Promise.all(FACES.map(f => document.fonts.load(...f))), wait(2500)]);
const [figure] = await Promise.all([portrait, fonts]);
try { liquid = figure && createLiquid($('#liquid'), { figure, layout, drawHidden }); } catch (e) { console.warn('Liquid effect is off:', e.message); }
if (!liquid) hero.classList.add('flat');
window.built = true;

if (live) { unbuild(); opening(); }
else { paused = false; sections().forEach(s => tick(s, false)); nowText.textContent = 'Page built'; $('#replay').remove(); liquid?.freeze(); }
