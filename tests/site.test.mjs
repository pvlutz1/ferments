import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { buildServiceWorker } from '../tools/build-offline.mjs';

test('the list of files for offline use is up to date', async () => {
  const saved = await readFile(new URL('../docs/sw.js', import.meta.url), 'utf8');
  assert.equal(saved, await buildServiceWorker(), 'Run node tools/build-offline.mjs');
});

test('text colors have enough contrast', async () => {
  const css = await readFile(new URL('../docs/css/app.css', import.meta.url), 'utf8');
  const color = (name) => new RegExp(`--${name}: #([0-9a-f]{6})`).exec(css)[1];
  const light = (hex) => [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    .reduce((sum, part, index) => sum + part * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (a, b) => {
    const [low, high] = [light(color(a)), light(color(b))].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  };
  const pairs = [
    ['text', 'background'], ['text', 'fill'], ['muted', 'background'], ['muted', 'surface'], ['on-accent', 'accent'],
    ['link', 'background'], ['ferment', 'ferment-fill'], ['cure', 'cure-fill'], ['ready', 'surface'],
    ['late', 'surface'], ['danger', 'fill'], ['danger', 'background'],
  ];
  for (const [a, b] of pairs) assert.ok(contrast(a, b) >= 4.5, `${a} on ${b}: ${contrast(a, b).toFixed(2)}`);
});

test('the page may reach the online helper, and nothing else', async () => {
  const { HELPER_ADDRESS } = await import('../docs/js/helper-address.js');
  const html = await readFile(new URL('../docs/index.html', import.meta.url), 'utf8');
  assert.equal(/connect-src ([^;]*);/.exec(html)[1], `'self' ${HELPER_ADDRESS}`);
});
