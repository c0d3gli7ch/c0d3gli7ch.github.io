// Reads where every character of an element sits on screen, so the text can be
// redrawn on a canvas (for the liquid's hidden layer) or broken into particles.

const WIDTHS = [[75, 'condensed'], [87.5, 'semi-condensed'], [100, 'normal'], [112.5, 'semi-expanded'], [125, 'expanded']];
const widthWord = v => {
  const n = parseFloat(v) || 100;
  return WIDTHS.reduce((a, b) => Math.abs(b[0] - n) < Math.abs(a[0] - n) ? b : a)[1];
};

export function fontOf(style) {
  return `${widthWord(style.fontStretch)} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

const rgb = c => (c.match(/[\d.]+/g) || [0, 0, 0]).map(Number);

export function glyphs(el, keep = () => true) {
  const out = [];
  const range = document.createRange();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node, i = 0;
  while ((node = walk.nextNode())) {
    const parent = node.parentElement;
    const st = getComputedStyle(parent);
    if (st.visibility === 'hidden' || st.display === 'none') continue;
    const font = fontOf(st), color = rgb(st.color);
    for (let k = 0; k < node.length; k++) {
      const ch = node.data[k];
      if (/\s/.test(ch)) continue;
      const index = i++;
      if (!keep(index, ch)) continue;
      range.setStart(node, k); range.setEnd(node, k + 1);
      const r = range.getBoundingClientRect();
      if (r.width) out.push({ ch, x: r.left, y: r.top, w: r.width, h: r.height, font, color });
    }
  }
  return out;
}

export function paint(ctx, list, dx = 0, dy = 0, fill) {
  let font = '', asc = 0, desc = 0;
  ctx.textBaseline = 'alphabetic';
  for (const g of list) {
    if (g.font !== font) {
      ctx.font = font = g.font;
      const m = ctx.measureText('Hg');
      asc = m.fontBoundingBoxAscent; desc = m.fontBoundingBoxDescent;
    }
    ctx.fillStyle = fill || `rgb(${g.color[0]},${g.color[1]},${g.color[2]})`;
    ctx.fillText(g.ch, g.x + dx, g.y + dy + (g.h - asc - desc) / 2 + asc);
  }
}
