// Sends one notification to a phone: Web Push with its encryption (RFC 8291)
// and proof of sender (VAPID, RFC 8292). No outside code.
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const SIGNING = { name: 'ECDSA', namedCurve: 'P-256' };
const HOUR_S = 60 * 60;
const RECORD_SIZE = 4096;

const utf8 = (text) => new TextEncoder().encode(text);
export const toBase64 = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromBase64 = (text) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0));

function join(...parts) {
  const all = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

async function derive(secret, salt, info, length) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

// keys is { p256dh, auth } of the phone. own and salt are given only in tests.
export async function encrypt(text, keys, {
  own = null, salt = crypto.getRandomValues(new Uint8Array(16)),
} = {}) {
  const sender = own ?? await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  const phoneBytes = fromBase64(keys.p256dh);
  const phone = await crypto.subtle.importKey('raw', phoneBytes, CURVE, false, []);
  const senderBytes = new Uint8Array(await crypto.subtle.exportKey('raw', sender.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: phone }, sender.privateKey, 256));
  const secret = await derive(shared, fromBase64(keys.auth), join(utf8('WebPush: info\0'), phoneBytes, senderBytes), 32);
  const contentKey = await derive(secret, salt, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await derive(secret, salt, utf8('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, join(utf8(text), new Uint8Array([2]))));
  const size = new Uint8Array(4);
  new DataView(size.buffer).setUint32(0, RECORD_SIZE);
  return join(salt, size, new Uint8Array([senderBytes.length]), senderBytes, sealed);
}

// The sender's own keys: { publicKey, privateKey } as they are stored.
export async function makeKeys() {
  const pair = await crypto.subtle.generateKey(SIGNING, true, ['sign', 'verify']);
  return {
    publicKey: toBase64(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateKey: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
}

// Apple asks for a new token at most once an hour, so callers keep it.
export async function makeToken({ privateKey }, audience, subject, now) {
  const expires = Math.floor(now / 1000) + 12 * HOUR_S;
  const part = (value) => toBase64(utf8(JSON.stringify(value)));
  const text = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: audience, exp: expires, sub: subject })}`;
  const key = await crypto.subtle.importKey('jwk', privateKey, SIGNING, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(text));
  return { token: `${text}.${toBase64(signature)}`, audience, renewAt: (expires - 2 * HOUR_S) * 1000 };
}

// Returns 'sent', 'gone' when the phone no longer takes them, or 'failed'.
export async function send(message, subscription, { publicKey, token }) {
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: String(12 * HOUR_S),
      Urgency: 'high',
      Authorization: `vapid t=${token}, k=${publicKey}`,
    },
    body: await encrypt(JSON.stringify(message), subscription.keys),
  });
  if (response.ok) return 'sent';
  console.warn(`The push service answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.status === 404 || response.status === 410 ? 'gone' : 'failed';
}
