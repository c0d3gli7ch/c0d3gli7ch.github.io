// One card number and six ways to keep it.
import { swap } from '../swap.js';
import * as c from '../crypto.js';

const PAN = '4111 1111 1111 1111', DIGITS = PAN.replaceAll(' ', '');
const METHODS = {
  full: { title: 'Full number', text: 'Readable by anyone who reaches it.', rule: 'Requirement 3.5.1: a stored card number has to be unreadable.', cls: 'p16', value: () => PAN, label: 'Card number 4111 1111 1111 1111' },
  mask: { title: 'Masked', text: 'Hides digits on a screen or a receipt. The full number can still exist behind it, so storage needs its own protection.', rule: 'Requirement 3.4.1: show at most the BIN and last four, unless the role has a documented need for more.', cls: 'p16', value: () => '4111 11•• •••• 1111', label: 'Card number masked to 4111 11, then 1111' },
  truncate: { title: 'Truncated', text: 'The middle digits are removed for good. Nobody can work them back out of the stored record.', rule: 'Requirement 3.5.1: an accepted way to make a stored number unreadable.', cls: 'p16', value: () => '4111 11__ ____ 1111', label: 'Card number cut down to 4111 11 and 1111' },
  hash: { title: 'Hashed', text: 'A one-way HMAC-SHA-256 of the whole number, worked out in your browser just now with a random key that has already been thrown away.', rule: 'Requirements 3.5.1 and 3.5.1.1: a hash of a card number has to be keyed.', cls: 'p64', value: () => c.hmac(DIGITS), label: 'A 64 character keyed hash' },
  token: { title: 'Tokenized', text: 'A random stand-in. The real number stays in one protected vault and every other system only sees this.', rule: 'Requirement 3.5.1: index tokens are an accepted method.', cls: 'p24', value: () => 'tok_' + c.hex(c.random(10)).toLowerCase(), label: 'A random token' },
  encrypt: { title: 'Encrypted', text: 'AES-256-GCM, done in your browser. This is the one method here that turns back into the full number for whoever holds the key.', rule: 'Requirement 3.5.1: strong cryptography, with the key management to match.', cls: 'p88', label: 'The encrypted card number', value: async () => { sealed = await c.gcm(DIGITS); return sealed.text; } },
};
let sealed;

export function card(root, { animate }) {
  const pan = root.querySelector('#pan'), out = root.querySelector('#method-text'), buttons = [...root.querySelectorAll('[data-mode]')];
  let stop = null;
  pan.textContent = ''; swap(pan, PAN, { cls: 'p16', animate: false });

  async function put(value, cls, label) {
    stop?.abort(); const run = stop = new AbortController();
    const v = await value; if (run.signal.aborted) return;
    pan.setAttribute('aria-label', label);
    await swap(pan, v, { cls, animate, gap: 1.6, signal: run.signal });
  }
  function show(mode) {
    const m = METHODS[mode];
    for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.mode === mode);
    out.innerHTML = `<h3>${m.title}</h3><p>${m.text}</p><p>${m.rule}</p>${mode === 'encrypt' ? '<button type="button" class="go" id="unlock">Decrypt with the key</button>' : ''}`;
    out.querySelector('#unlock')?.addEventListener('click', async e => {
      const b = e.currentTarget, back = b.dataset.open;
      b.dataset.open = back ? '' : 1; b.textContent = back ? 'Decrypt with the key' : 'Lock it again';
      if (back) put(sealed.text, 'p88', m.label);
      else put((await sealed.open()).replace(/(.{4})(?=.)/g, '$1 '), 'p16', METHODS.full.label);
    });
    return put(m.value(), m.cls, m.label);
  }
  for (const b of buttons) b.addEventListener('click', () => show(b.dataset.mode));
  return { target: () => root.querySelector('[data-mode=truncate]'), run: () => show('truncate') };
}
