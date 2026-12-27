import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import worker, { readAddress } from '../worker/index.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const SITE = 'https://pvlutz1.github.io';
const ask = (url, headers = { Origin: SITE }) =>
  worker.fetch(new Request(`https://helper.example/recipe?url=${encodeURIComponent(url)}`, { headers }));

test('hands back only the recipe data', async () => {
  globalThis.fetch = async () => new Response(`<html><p>Secret</p><script type="application/ld+json">{"@type":"WebSite"}</script>
    <script class="a" type='application/ld+json' id=x>{"@type":"Recipe"}</script></html>`);
  const response = await ask('https://example.com/a');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), SITE);
  assert.deepEqual(await response.json(), { data: ['{"@type":"Recipe"}'] });
});

test('refuses other sites and odd addresses', async () => {
  globalThis.fetch = async () => assert.fail('must not fetch');
  assert.equal((await ask('https://example.com/a', {})).status, 403);
  assert.equal((await ask('https://example.com/a', { Origin: 'https://evil.example' })).status, 403);
  for (const url of ['', 'file:///etc/passwd', 'http://localhost/', 'http://127.0.0.1/', 'http://[::1]/', 'https://a:b@example.com/', 'https://example.com:8443/']) {
    assert.equal(readAddress(url), null, url);
    assert.equal((await ask(url)).status, 400, url);
  }
});

test('says when the page could not be read', async () => {
  globalThis.fetch = async () => new Response('No', { status: 403 });
  assert.equal((await ask('https://example.com/a')).status, 502);
  globalThis.fetch = async () => { throw new TypeError('down'); };
  assert.equal((await ask('https://example.com/a')).status, 502);
});
