// Particle disintegration.
// Text is sampled into points. Every point knows where it starts and where it
// ends, and the vertex shader works out the flight, so scrubbing is free.
import { glyphs, paint } from './text.js';

const VERT = `
attribute vec4 path;            // from.xy, to.xy
attribute vec4 seed;            // random, random, order out, fades away (1) or lands (0)
attribute vec3 c0, c1;
uniform vec2 res; uniform vec4 shift; uniform float t, spread, grain, hold, blow, dpr, time;
varying vec4 col;
vec2 flow(vec2 p){
  return vec2(sin(p.y*.011+time*.7)+.5*sin(p.y*.027-p.x*.008), cos(p.x*.010-time*.6)+.5*cos(p.x*.023+p.y*.009));
}
void main(){
  float k = clamp(t*(1.+spread)-seed.z*spread, 0., 1.);
  float e = k*k*(3.-2.*k), mid = sin(3.14159*k);
  vec2 a = path.xy+shift.xy, b = path.zw+shift.zw, p;
  float s = grain;
  if(seed.w>.5){
    vec2 drift = (vec2(.75,-.62)+ (seed.xy-.5)*1.5)*blow*(.35+seed.x);
    p = a + drift*k*k + flow(a+seed.xy*90.)*blow*.22*k;
    s *= 1.-.55*k;
    col = vec4(c0, 1.-k*k);
  } else {
    p = mix(a,b,e) + (flow(mix(a,b,e)+seed.xy*140.)*.55+(seed.xy-.5)*1.3)*blow*mid;
    s *= 1.-.35*mid;
    col = vec4(mix(c0,c1,e),1.);
  }
  if(hold<.5 && (k<=0.||k>=1.)) s = 0.;
  gl_Position = vec4(p.x/res.x*2.-1., 1.-p.y/res.y*2., 0., s>0.?1.:0.);
  gl_PointSize = max(s*dpr,1.);
}`;
const FRAG = `precision mediump float; varying vec4 col; void main(){ gl_FragColor = vec4(col.rgb*col.a, col.a); }`;

const LIMIT = innerWidth < 700 ? 16000 : 42000;
let gl, prog, canvas, dpr = 1, raf = 0;
const loc = {}, jobs = new Set();

export function initDust(el) {
  canvas = el;
  gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return false;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  for (const n of ['path', 'seed', 'c0', 'c1']) loc[n] = gl.getAttribLocation(prog, n);
  for (const n of ['res', 'shift', 't', 'spread', 'grain', 'hold', 'blow', 'dpr', 'time']) loc[n] = gl.getUniformLocation(prog, n);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
  addEventListener('resize', size); size();
  return true;
}

// Text to points. `gap` is the spacing in css pixels.
function sample(list, gap) {
  if (!list.length) return [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const g of list) { x0 = Math.min(x0, g.x); y0 = Math.min(y0, g.y); x1 = Math.max(x1, g.x + g.w); y1 = Math.max(y1, g.y + g.h); }
  x0 = Math.floor(x0) - 8; y0 = Math.floor(y0) - 8;
  const w = Math.ceil(x1 - x0) + 16, h = Math.ceil(y1 - y0) + 16;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  paint(ctx, list, -x0, -y0);
  const px = ctx.getImageData(0, 0, w, h).data, pts = [];
  for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) {
    const i = ((y | 0) * w + (x | 0)) * 4;
    if (px[i + 3] > 110) pts.push([x + x0, y + y0, px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]);
  }
  return pts;
}
const fit = (list, gap) => { let p = sample(list, gap); while (p.length > LIMIT) { gap *= 1.25; p = sample(list, gap); } return [p, gap]; };

function build(from, to, { gap = 2.5, order = 'sweep' }) {
  let [a, g] = fit(from, gap), b = [];
  if (to) { let g2; [b, g2] = fit(to, g); if (g2 > g) { g = g2; a = sample(from, g); } }
  const byX = (p, q) => p[0] - q[0];
  if (order === 'sweep') { a.sort(byX); b.sort(byX); }
  else { a.sort(() => Math.random() - .5); b.sort(() => Math.random() - .5); }
  const n = Math.max(a.length, b.length), size = 14, data = new Float32Array(n * size);
  const land = b.length > 0;
  for (let i = 0; i < n; i++) {
    const k = n > 1 ? i / (n - 1) : 0;
    const p = a.length ? a[Math.min(a.length - 1, Math.floor(k * a.length))] : b[i];
    const q = land ? b[Math.min(b.length - 1, Math.floor(k * b.length))] : p;
    data.set([p[0], p[1], q[0], q[1], Math.random(), Math.random(), order === 'sweep' ? k : Math.random(), land ? 0 : 1, p[2], p[3], p[4], q[2], q[3], q[4]], i * size);
  }
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return { buf, n, gap: g, a, b };
}

function draw() {
  raf = 0;
  gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(loc.res, innerWidth, innerHeight); gl.uniform1f(loc.dpr, dpr); gl.uniform1f(loc.time, performance.now() / 1000);
  let busy = false;
  for (const j of jobs) {
    j.tick && j.tick();
    if (j.dead || j.t <= 0 && !j.hold || j.t >= 1 && !j.hold) continue;
    busy ||= !j.scrub;
    gl.bindBuffer(gl.ARRAY_BUFFER, j.buf);
    const st = 56, at = (l, n, o) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, st, o); };
    at(loc.path, 4, 0); at(loc.seed, 4, 16); at(loc.c0, 3, 32); at(loc.c1, 3, 44);
    gl.uniform4fv(loc.shift, j.shift || [0, 0, 0, 0]);
    gl.uniform1f(loc.t, j.t); gl.uniform1f(loc.spread, j.spread); gl.uniform1f(loc.grain, j.gap * 1.08);
    gl.uniform1f(loc.hold, j.hold ? 1 : 0); gl.uniform1f(loc.blow, j.blow);
    gl.drawArrays(gl.POINTS, 0, j.n);
  }
  if (busy) raf = requestAnimationFrame(draw);
}
export const redraw = () => { if (gl && !raf) raf = requestAnimationFrame(draw); };

// Wipes an element left to right in step with its particles.
function wipe(el, pts, edge, side) {
  if (!el) return;
  if (edge <= 0 && side === 'out' || edge >= 1 && side === 'in') { el.style.maskImage = el.style.webkitMaskImage = ''; el.style.opacity = ''; return; }
  if (edge >= 1 && side === 'out' || edge <= 0 && side === 'in') { el.style.opacity = 0; return; }
  const x = pts[Math.min(pts.length - 1, Math.floor(edge * pts.length))][0] - el.getBoundingClientRect().left;
  el.style.opacity = '';
  const m = side === 'out' ? `linear-gradient(90deg,transparent ${x - 4}px,#000 ${x + 6}px)` : `linear-gradient(90deg,#000 ${x - 6}px,transparent ${x + 4}px)`;
  el.style.maskImage = el.style.webkitMaskImage = m;
}

const free = j => { j.dead = true; jobs.delete(j); gl.deleteBuffer(j.buf); };

/** Turn one piece of text into another (or into nothing, when `to` is null). */
export function morph({ from, to = null, src, dst, ms = 1100, blow = 90, spread = .8, order = 'sweep', gap, signal }) {
  if (!gl || !from.length) { if (src) src.style.opacity = 0; if (dst) dst.style.opacity = ''; return Promise.resolve(); }
  const j = { ...build(from, to, { gap, order }), t: 0, blow, spread, hold: order === 'burst' };
  jobs.add(j);
  const t0 = performance.now();
  return new Promise(done => {
    const end = () => { if (j.dead) return; free(j); for (const e of [src, dst]) if (e) { e.style.maskImage = e.style.webkitMaskImage = ''; } if (src) src.style.opacity = 0; if (dst) dst.style.opacity = ''; redraw(); done(); };
    signal?.addEventListener('abort', end, { once: true });
    j.tick = () => {
      const p = Math.min((performance.now() - t0) / ms, 1);
      j.t = p;
      if (order === 'sweep') {
        const lead = p * (1 + spread) / spread, tail = (p * (1 + spread) - 1) / spread;
        wipe(src, j.a, lead, 'out'); if (to) wipe(dst, j.b, tail, 'in');
      }
      if (p >= 1) end();
    };
    if (dst) dst.style.opacity = 0;
    redraw(); setTimeout(end, ms + 900);
  });
}

/** Tie an element's disintegration to a number between 0 and 1, such as scroll. */
export function scrubber(el, { blow = 260, spread = .7, gap = 3 } = {}) {
  let j = null;
  return {
    capture() { this.release(); if (!gl) return; j = { ...build(glyphs(el), null, { gap }), t: 0, blow, spread, scrub: true, shift: [0, 0, 0, 0], y: el.getBoundingClientRect().top }; jobs.add(j); },
    release() { if (j) { free(j); j = null; el.style.maskImage = el.style.webkitMaskImage = ''; el.style.opacity = ''; redraw(); } },
    set(v) { if (!j) return; if (v === 0 && j.t === 0) return; j.t = v; j.shift[1] = el.getBoundingClientRect().top - j.y; wipe(el, j.a, v * (1 + spread) / spread, 'out'); redraw(); },
    get ready() { return !!j; },
  };
}
export { glyphs };
