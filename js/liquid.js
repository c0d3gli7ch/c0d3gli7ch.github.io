// Liquid cursor reveal.
// A small fluid simulation runs behind the hero. Its dye is used as a mask:
// wherever there is enough of it, the hidden layer shows through.

const VERT = `#version 300 es
in vec2 p; out vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform vec2 px; `;

const FRAG = {
  splat: `uniform sampler2D a; uniform vec2 at; uniform vec3 val; uniform float r, asp;
    void main(){ vec2 d = v-at; d.x*=asp; o = vec4(texture(a,v).xyz + exp(-dot(d,d)/r)*val, 1.); }`,
  advect: `uniform sampler2D vel, a; uniform float dt, fade;
    void main(){ o = texture(a, v - dt*texture(vel,v).xy*px)/(1.+fade*dt); }`,
  dye: `uniform sampler2D vel, a; uniform float dt, fade, asp, pool; uniform vec3 blob[7];
    void main(){
      float d = texture(a, v - dt*texture(vel,v).xy*px).x/(1.+fade*dt), m = 0.;
      for(int i=0;i<7;i++){ vec2 q = v-blob[i].xy; q.x*=asp; m += exp(-dot(q,q)/(blob[i].z*blob[i].z)); }
      o = vec4(min(max(d, min(m,1.1)*pool), 1.3), 0., 0., 1.); }`,
  div: `uniform sampler2D vel;
    void main(){
      float L=texture(vel,v-vec2(px.x,0.)).x, R=texture(vel,v+vec2(px.x,0.)).x;
      float B=texture(vel,v-vec2(0.,px.y)).y, T=texture(vel,v+vec2(0.,px.y)).y;
      vec2 c=texture(vel,v).xy;
      if(v.x<px.x)L=-c.x; if(v.x>1.-px.x)R=-c.x; if(v.y<px.y)B=-c.y; if(v.y>1.-px.y)T=-c.y;
      o = vec4(.5*(R-L+T-B),0.,0.,1.); }`,
  press: `uniform sampler2D a, dv;
    void main(){
      o = vec4((texture(a,v-vec2(px.x,0.)).x+texture(a,v+vec2(px.x,0.)).x+texture(a,v-vec2(0.,px.y)).x
        +texture(a,v+vec2(0.,px.y)).x-texture(dv,v).x)*.25,0.,0.,1.); }`,
  grad: `uniform sampler2D a, vel;
    void main(){
      vec2 g = vec2(texture(a,v+vec2(px.x,0.)).x-texture(a,v-vec2(px.x,0.)).x, texture(a,v+vec2(0.,px.y)).x-texture(a,v-vec2(0.,px.y)).x);
      o = vec4(texture(vel,v).xy-g,0.,1.); }`,
  // Final picture: engraved portrait and hidden text, bent at the liquid's edge.
  show: `uniform sampler2D dye, fig, txt; uniform vec2 size; uniform vec4 box; uniform float dpr;
    float D(vec2 q){ return texture(dye,q).x; }
    void main(){
      float m = D(v);
      vec2 e = px*1.5;
      vec2 g = vec2(D(v+vec2(e.x,0.))-D(v-vec2(e.x,0.)), D(v+vec2(0.,e.y))-D(v-vec2(0.,e.y)));
      float w = max(fwidth(m),.0015), a = smoothstep(.34-w,.34+w,m);
      float rim = 1.-smoothstep(.34,.72,m);
      vec2 n = g/(length(g)+.02);
      vec2 u = v - n*rim*rim*.035;
      vec2 c = vec2(u.x,1.-u.y)*size;                 // css pixels from the top left
      vec2 f = (c-box.xy)/box.zw;
      float lum = 0.;
      if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){
        float vig = smoothstep(0.,.2,f.x)*smoothstep(0.,.05,f.y)*smoothstep(1.,.97,f.x);
        lum = clamp((texture(fig,f).r-.02)*1.3,0.,1.)*vig;
      }
      float pitch = 6.5;
      float y = c.y + 9.*sin(c.x*.0085) + 5.*sin(c.x*.021+2.) - texture(fig,f,4.).r*22.;
      float tri = abs(fract(y/pitch)-.5)*2., k = 1.6/(pitch*dpr);
      float ink = smoothstep(tri-k,tri+k,lum*1.04) * smoothstep(.02,.15,lum);
      vec3 mint = vec3(.553,.941,.706);
      vec3 col = mint*ink;
      col = mix(col, vec3(1.), texture(txt,vec2(u.x,1.-u.y)).a);
      vec3 N = normalize(vec3(-g*7.,.35));
      col += pow(max(dot(N,normalize(vec3(-.45,.75,.6))),0.),22.)*rim*.9;
      o = vec4(col*a, a); }`,
};

export function createLiquid(canvas, { figure, layout, drawHidden }) {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const vs = shader(gl.VERTEX_SHADER, VERT);
  const prog = {};
  for (const [name, src] of Object.entries(FRAG)) {
    const p = gl.createProgram();
    gl.attachShader(p, vs); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, HEAD + src));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n);
    }
    prog[name] = { p, u };
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = () => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    return t;
  };
  const target = (w, h, inner, format) => {
    const make = () => {
      const t = texture();
      gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, gl.HALF_FLOAT, null);
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f };
    };
    let a = make(), b = make();
    return { w, h, get read() { return a; }, get write() { return b; }, swap() { [a, b] = [b, a]; }, free() { for (const x of [a, b]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } } };
  };

  const figTex = texture(), txtTex = texture();
  gl.bindTexture(gl.TEXTURE_2D, figTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, figure);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  let W = 1, H = 1, dpr = 1, sharp = 1.75, count = 0, slow = 0, vel, dye, prs, dvg, place;
  const hidden = document.createElement('canvas');

  function repaintText() {
    hidden.width = Math.round(W * dpr); hidden.height = Math.round(H * dpr);
    const c = hidden.getContext('2d'); c.scale(dpr, dpr);
    drawHidden(c, W, H);
    gl.bindTexture(gl.TEXTURE_2D, txtTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, hidden);
  }
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    dpr = Math.min(devicePixelRatio || 1, sharp);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const asp = W / H, dims = n => asp > 1 ? [Math.round(n * asp), n] : [n, Math.round(n / asp)];
    [vel, dye, prs, dvg].forEach(t => t && t.free());
    vel = target(...dims(128), gl.RG16F, gl.RG); prs = target(...dims(128), gl.R16F, gl.RED);
    dvg = target(...dims(128), gl.R16F, gl.RED); dye = target(...dims(360), gl.R16F, gl.RED);
    place = layout(W, H);
    repaintText();
  }

  function pass(name, out, set) {
    const { p, u } = prog[name];
    gl.useProgram(p); let unit = 0;
    for (const [k, val] of Object.entries(set)) {
      const l = u[k]; if (l === undefined) continue;
      if (val instanceof WebGLTexture) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, val); gl.uniform1i(l, unit++); }
      else if (typeof val === 'number') gl.uniform1f(l, val);
      else if (k === 'blob') gl.uniform3fv(l, val);
      else gl[`uniform${val.length}fv`](l, val);
    }
    gl.activeTexture(gl.TEXTURE0);
    if (out) { gl.bindFramebuffer(gl.FRAMEBUFFER, out.write.f); gl.viewport(0, 0, out.w, out.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (out) out.swap();
  }
  const texel = t => [1 / t.w, 1 / t.h];

  let pool = 0, poolTo = 0, clock = 0, last = 0, raf = 0, seen = true, still = false;
  const blobs = new Float32Array(21), queue = [];

  function step(dt, real = dt) {
    clock += dt; pool += (poolTo - pool) * (1 - Math.exp(-real * 2.2));
    const asp = W / H;
    for (const s of queue.splice(0)) {
      pass('splat', vel, { a: vel.read.t, at: [s.x, s.y], val: [s.dx, s.dy, 0], r: s.r * 1.6, asp });
      pass('splat', dye, { a: dye.read.t, at: [s.x, s.y], val: [s.ink, 0, 0], r: s.r, asp });
    }
    pass('div', dvg, { vel: vel.read.t, px: texel(vel) });
    for (let i = 0; i < 16; i++) pass('press', prs, { a: prs.read.t, dv: dvg.read.t, px: texel(vel) });
    pass('grad', vel, { a: prs.read.t, vel: vel.read.t, px: texel(vel) });
    pass('advect', vel, { vel: vel.read.t, a: vel.read.t, px: texel(vel), dt, fade: .55 });
    // The pool is a handful of blobs that drift around the portrait.
    place.pool.forEach(([x, y, r], i) => {
      const t = clock * .5 + i * 1.9;
      blobs.set([(x + Math.sin(t) * r * .16) / W, 1 - (y + Math.cos(t * .83) * r * .16) / H, r / H * (.35 + .65 * pool)], i * 3);
    });
    pass('dye', dye, { vel: vel.read.t, a: dye.read.t, px: texel(vel), dt, fade: .85 * real / dt, asp, pool, blob: blobs });
  }
  const show = () => pass('show', null, { dye: dye.read.t, fig: figTex, txt: txtTex, px: texel(dye), size: [W, H], box: place.figure, dpr });

  function frame(now) {
    raf = 0;
    if (!seen || document.hidden) return;
    const real = Math.min((now - last) / 1000 || .016, .1); last = now;
    // A slow graphics chip gets a lighter version after the first second.
    if (count < 60) { slow += real; if (++count === 60 && slow / 60 > .03 && sharp > 1) { sharp = 1; resize(); } }
    step(Math.min(real, 1 / 45), real);
    show();
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !still) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  new ResizeObserver(() => { resize(); if (still) freeze(); else wake(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  resize();

  function freeze() { still = true; pool = poolTo = 1; for (let i = 0; i < 3; i++) step(.016); show(); }

  // x and y are css pixels inside the hero, dx and dy the distance just moved.
  function stir(x, y, dx, dy, size = 1) {
    const speed = Math.min(Math.hypot(dx, dy) / 40, 1);
    const r = (.0022 + .0052 * speed) * size * (W < 700 ? .55 : 1);
    const n = Math.min(6, 1 + Math.floor(Math.hypot(dx, dy) / 26));
    for (let i = 1; i <= n; i++) {
      const k = i / n - 1;
      queue.push({ x: (x + dx * k) / W, y: 1 - (y + dy * k) / H, dx: dx / W * 5200 / n, dy: -dy / H * 5200 / n, r, ink: .55 });
    }
    wake();
  }

  return { stir, freeze, repaintText, pour: v => { poolTo = v; wake(); }, drain() { pool = poolTo = 0; }, get size() { return [W, H]; } };
}
