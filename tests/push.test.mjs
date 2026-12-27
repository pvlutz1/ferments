import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encrypt, fromBase64, makeKeys, makeToken, toBase64 } from '../worker/push.js';

test('encrypts as in the example of RFC 8291', async () => {
  const publicText = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const bytes = fromBase64(publicText);
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const jwk = { kty: 'EC', crv: 'P-256', x: toBase64(bytes.slice(1, 33)), y: toBase64(bytes.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' };
  const own = {
    publicKey: await crypto.subtle.importKey('raw', bytes, curve, true, []),
    privateKey: await crypto.subtle.importKey('jwk', jwk, curve, false, ['deriveBits']),
  };
  const phone = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
  const sealed = await encrypt('When I grow up, I want to be a watermelon', phone, { own, salt: fromBase64('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(toBase64(sealed), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});

test('signs a token that the public key confirms', async () => {
  const keys = await makeKeys();
  assert.equal(keys.publicKey.length, 87);
  const now = Date.parse('2026-03-01T12:00:00Z');
  const { token, renewAt } = await makeToken(keys, 'https://web.push.apple.com', 'https://site.example/', now);
  const [head, claims, signature] = token.split('.');
  const read = (part) => JSON.parse(new TextDecoder().decode(fromBase64(part)));
  assert.deepEqual(read(head), { typ: 'JWT', alg: 'ES256' });
  assert.deepEqual(read(claims), { aud: 'https://web.push.apple.com', exp: now / 1000 + 43200, sub: 'https://site.example/' });
  assert.ok(renewAt > now + 60 * 60 * 1000 && renewAt < now + 43200_000);
  const key = await crypto.subtle.importKey('raw', fromBase64(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, fromBase64(signature), new TextEncoder().encode(`${head}.${claims}`)));
});
