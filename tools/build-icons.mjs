// Draws the PNG icons from docs/icons/icon.svg. Needs Playwright. Run it only
// when the drawing changes, then run tools/build-offline.mjs.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const icons = fileURLToPath(new URL('../docs/icons/', import.meta.url));
const drawing = await readFile(`${icons}icon.svg`, 'utf8');
const browser = await chromium.launch();
for (const size of [180, 192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${drawing}`);
  await page.screenshot({ path: `${icons}icon-${size}.png` });
}
await browser.close();
