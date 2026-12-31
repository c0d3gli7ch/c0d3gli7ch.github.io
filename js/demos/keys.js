// A key ceremony: two halves, one key, and a key block to carry it.
import { swap } from '../swap.js';
import * as c from '../crypto.js';
const four = s => s.replace(/(.{4})(?=.)/g, '$1 ');

export function keys(root, { animate }) {
  const $ = s => root.querySelector(s), btn = $('.go'), note = $('#key-note'), out = $('#key-block'), legend = $('#legend');
  let a, b, key, state = 0;
  async function deal(first) {
    a = c.random(16); b = c.random(16); legend.hidden = true;
    note.textContent = 'Waiting for both halves. Either one alone says nothing about the key.';
    btn.textContent = 'Combine both halves'; state = 0;
    swap($('#key-a'), four(c.hex(a)), { cls: 'n32', animate: animate && !first }); swap($('#key-b'), four(c.hex(b)), { cls: 'n32', animate: animate && !first });
    await swap(out, '•'.repeat(32).replace(/(.{4})(?=.)/g, '$1 '), { cls: 'n32', animate: animate && !first });
  }
  async function combine() {
    key = c.xor(a, b);
    const cv = await c.checkValue(key);
    await swap(out, '•'.repeat(32).replace(/(.{4})(?=.)/g, '$1 '), { cls: 'n32', animate: false });
    note.textContent = `The halves are combined with XOR and the key now exists, but only in here. The custodians compare its check value, ${cv}, to know it loaded correctly.`;
    btn.textContent = 'Wrap it for the card reader'; state = 1;
  }
  async function wrap() {
    const block = await c.keyBlock(c.random(16), 'D0112P0AE00N0000', key);
    note.textContent = 'A TR-31 key block, ready to load into the reader. The first 16 characters say what the key may do, and they are sealed in with it, so nobody can quietly change the rules.';
    await swap(out, block, { cls: 'n28', animate, blow: 110 });
    [...out.querySelectorAll('b')].slice(0, 16).forEach(e => e.classList.add('head16'));
    legend.hidden = false; btn.textContent = 'Start again with new halves'; state = 2;
  }
  deal(true);
  return () => [combine, wrap, deal][state]();
}
