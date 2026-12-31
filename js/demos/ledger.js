// Four sales in a Merkle tree with a signed root. Change one and watch what moves.
import { swap } from '../swap.js';
import * as c from '../crypto.js';

export function ledger(root, { animate }) {
  const tree = root.querySelector('#tree'), btn = root.querySelector('.go'), note = root.querySelector('#tree-note'), state = root.querySelector('#sig-state');
  const sales = [['Dinner for two', 6200], ['Table 7', 1850], ['Takeaway', 740], ['The bar', 2300]];
  const money = n => '₹' + n.toLocaleString('en-IN');
  tree.innerHTML = `<div class="lv root"><div class="cell"><span>Root</span><div class="mono" data-h="r"></div></div></div>
    <div class="lv two">${[0, 1].map(i => `<div class="cell"><div class="mono" data-h="m${i}"></div></div>`).join('')}</div>
    <div class="lv four">${[0, 1, 2, 3].map(i => `<div class="cell"><div class="mono" data-h="l${i}"></div></div>`).join('')}</div>
    <div class="lv four sales">${sales.map(([n, v], i) => `<div class="sale"><span>${n}</span><b data-v="${i}">${money(v)}</b></div>`).join('')}</div>`;
  const shown = {}; let key, sig, bad = false;

  async function build(first) {
    const leaf = await Promise.all(sales.map(([n, v]) => c.sha256(`${n}|${v * 100}`)));
    const mid = [await c.pairHash(leaf[0], leaf[1]), await c.pairHash(leaf[2], leaf[3])], top = await c.pairHash(...mid);
    if (first) { key = await c.signer(); sig = await key.sign(top); }
    const now = { r: top, m0: mid[0], m1: mid[1], l0: leaf[0], l1: leaf[1], l2: leaf[2], l3: leaf[3] };
    let changed = 0;
    // Bottom to top, the way the change travels.
    for (const level of [['l0', 'l1', 'l2', 'l3'], ['m0', 'm1'], ['r']]) await Promise.all(level.map(k => {
      const v = c.hex(now[k]).slice(0, 8), el = tree.querySelector(`[data-h="${k}"]`);
      if (shown[k] === v) return; changed++; shown[k] = v;
      el.closest('.cell').classList.toggle('bad', !first && bad);
      return swap(el, v, { cls: 'n8', animate: animate && !first, ms: 650, blow: 45, gap: 1.5 });
    }));
    return { changed, valid: await key.verify(sig, top) };
  }
  async function run() {
    bad = !bad; sales[0][1] = bad ? 620 : 6200;
    const v = tree.querySelector('[data-v="0"]'); v.textContent = money(sales[0][1]); v.closest('.sale').classList.toggle('bad', bad);
    const { changed, valid } = await build();
    root.classList.toggle('broken', !valid);
    state.textContent = valid ? 'Signed' : 'Signature does not match';
    note.textContent = valid ? 'The original amount gives the original root again, and the signature fits.' : `One amount changed, so ${changed} hashes changed with it, all the way up. The old signature no longer fits the new root.`;
    btn.textContent = bad ? 'Put ₹6,200 back' : 'Change ₹6,200 to ₹620';
  }
  build(true);
  return run;
}
