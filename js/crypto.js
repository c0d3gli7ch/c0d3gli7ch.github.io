// The real cryptography behind the demos, built on the browser's own AES.
// Everything runs on random keys and a published test card number.

const subtle = globalThis.crypto?.subtle;
export const ready = !!subtle;
const ZERO = new Uint8Array(16);

export const random = n => crypto.getRandomValues(new Uint8Array(n));
export const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
export const unhex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
export const xor = (a, b) => a.map((x, i) => x ^ b[i]);
const join = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

const aes = key => subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt', 'decrypt']);
// Whole blocks only. The browser always adds a padding block, which is cut off again.
async function cbc(key, iv, data) { return new Uint8Array(await subtle.encrypt({ name: 'AES-CBC', iv }, await aes(key), data)).slice(0, data.length); }
export const seal = (key, block) => cbc(key, ZERO, block);
export async function open(key, block) {
  const pad = await seal(key, xor(new Uint8Array(16).fill(16), block));     // makes the padding check pass
  return new Uint8Array(await subtle.decrypt({ name: 'AES-CBC', iv: ZERO }, await aes(key), join(block, pad)));
}

/* AES-CMAC, NIST SP 800-38B */
const double = b => { const o = new Uint8Array(16); for (let i = 0; i < 16; i++) o[i] = (b[i] << 1) | (b[i + 1] >> 7); if (b[0] & 128) o[15] ^= 0x87; return o; };
export async function cmac(key, data) {
  const k1 = double(await seal(key, ZERO)), k2 = double(k1);
  const full = data.length > 0 && data.length % 16 === 0, cut = full ? data.length - 16 : data.length - data.length % 16;
  const last = new Uint8Array(16); last.set(data.slice(cut)); if (!full) last[data.length - cut] = 0x80;
  const out = await cbc(key, ZERO, join(data.slice(0, cut), xor(last, full ? k1 : k2)));
  return out.slice(-16);
}
/** Check value: the start of a CMAC over a block of zeros. */
export const checkValue = async key => hex(await cmac(key, ZERO)).slice(0, 6);

/* PIN block, ISO 9564-1 format 4 */
export const pinField = pin => unhex('4' + pin.length.toString(16) + pin + 'A'.repeat(14 - pin.length) + hex(random(8)));
export const panField = pan => unhex((Math.max(0, pan.length - 12) + pan.padStart(12, '0')).padEnd(32, '0'));
export const sealPin = async (key, field, pan) => seal(key, xor(await seal(key, field), panField(pan)));
export const openPin = async (key, block, pan) => open(key, xor(await open(key, block), panField(pan)));

/* Key block, ASC X9 TR-31 version D */
async function derive(kbpk, use) {
  const bits = kbpk.length * 8, out = [];
  for (let i = 1; i <= Math.ceil(bits / 128); i++) out.push(await cmac(kbpk, new Uint8Array([i, 0, use, 0, 0, bits / 64, bits >> 8, bits & 255])));
  return join(...out).slice(0, kbpk.length);
}
export async function keyBlock(kbpk, header, key) {
  const body = join(new Uint8Array([key.length * 8 >> 8, key.length * 8 & 255]), key, random(16 - (key.length + 2) % 16));
  const mac = await cmac(await derive(kbpk, 1), join(new TextEncoder().encode(header), body));
  return header + hex(await cbc(await derive(kbpk, 0), mac, body)) + hex(mac);
}

/* Hashing, signing and card encryption */
export const sha256 = async data => new Uint8Array(await subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data));
export const pairHash = (a, b) => sha256(join(a, b));
export async function signer() {
  const k = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']), how = { name: 'ECDSA', hash: 'SHA-256' };
  return { sign: d => subtle.sign(how, k.privateKey, d), verify: (s, d) => subtle.verify(how, k.publicKey, s, d) };
}
export async function hmac(text) {
  const k = await subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await subtle.sign('HMAC', k, new TextEncoder().encode(text)));
}
export async function gcm(text) {
  const k = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), iv = random(12);
  const c = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(text)));
  return { text: hex(join(iv, c)), open: async () => new TextDecoder().decode(await subtle.decrypt({ name: 'AES-GCM', iv }, k, c)) };
}
export const luhn = s => [...s].reverse().reduce((n, c, i) => { let d = +c; if (i % 2 && (d *= 2) > 9) d -= 9; return n + d; }, 0) % 10 === 0;
