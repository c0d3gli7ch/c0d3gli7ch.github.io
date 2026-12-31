import { swap } from '../swap.js';
import * as c from '../crypto.js';
import { wait } from '../crew.js';

const PAN = '4111111111111111';
const four = s => s.replace(/(.{4})(?=.)/g, '$1 ');

export function pin(root, { animate, crew }) {
  const $ = s => root.querySelector(s), btn = $('.go'), keys = $('#keys'), dots = $('#dots'), note = $('#pin-note'), under = $('#pin-under');
  keys.innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', ''].map(k => k ? `<i data-k="${k}">${k}</i>` : '<i class="none"></i>').join('');
  const opt = { animate, cls: 'n32' };
  let state = 0, reader, bank, block;

  async function enter() {
    const digits = [...c.random(4)].map(x => String(x % 10)).join('');
    reader = c.random(16); bank = c.random(16);
    dots.textContent = ''; dots.classList.add('on');
    for (const d of digits) {
      const key = keys.querySelector(`[data-k="${d}"]`);
      if (animate) await crew.fly('review', crew.corner(key, .5, .6), 190).catch(() => {});
      key.classList.add('down'); dots.textContent += '•';
      if (animate) await wait(90);
      key.classList.remove('down');
    }
    const field = c.pinField(digits);
    swap($('#pan-field'), four(c.hex(c.panField(PAN))), opt);
    await swap($('#pin-field'), four(c.hex(field)), opt);
    block = await c.sealPin(reader, field, PAN);
    under.textContent = 'What leaves the reader';
    note.textContent = 'The PIN and the card number are mixed and encrypted together, so the same PIN looks different on every card and every sale.';
    await swap($('#pin-block'), four(c.hex(block)), opt);
    btn.textContent = 'Re-encrypt it for the bank'; state = 1;
  }
  async function translate() {
    block = await c.sealPin(bank, await c.openPin(reader, block, PAN), PAN);
    under.textContent = 'What the bank receives';
    note.textContent = 'An HSM opened the block and sealed it again under the bank’s key. The PIN was readable only inside that hardware, and nobody saw it.';
    await swap($('#pin-block'), four(c.hex(block)), opt);
    btn.textContent = 'Enter another random PIN'; state = 0;
  }
  return () => state ? translate() : enter();
}
