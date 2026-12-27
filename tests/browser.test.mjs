// Goes through the site as the owner does. Skipped without Playwright.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { address, browser, errors, heading, options, page, tap } from './browser-page.mjs';

const fill = (label, text) => page.getByLabel(label, { exact: true }).fill(text);
const sees = (text) => page.getByText(text, { exact: true }).first().waitFor();
const shot = (name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null);
const tab = (name) => page.locator('#tabs').getByRole('link', { name }).tap();
const daysAgo = (count) => {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

async function addRecipe({ name = 'Dill pickles', kind = 'Ferment', from = '7', to = '14', ongoing = false, ingredients = '1 kg cucumbers\n35 g salt\n1 l water', task = 'Stir' } = {}) {
  await tab('Recipes');
  await heading('Recipes');
  await page.goto(`${address}#recipes/new`);
  await heading('New recipe');
  await fill('Name', name);
  await tap(kind, 'radio');
  await fill('Ingredients', ingredients);
  await fill('Method', 'Pack the jar.\nCover with brine.');
  if (ongoing) await page.getByText('Ongoing, like a sourdough starter').tap();
  else {
    await fill('From (days)', from);
    await fill('To (days)', to);
  }
  if (task) {
    await tap('Add a task');
    await fill('Task', task);
  }
  await shot('recipe-form');
  await tap('Save recipe');
  await heading(name);
}

async function startBatch(started, ingredients) {
  await tap('Start a batch', 'link');
  await heading('Start a batch');
  await fill('Start date', started);
  if (ingredients) await fill('Ingredients', ingredients);
  await tap('Start batch');
}

test('recipe, batch, note, finish and past', options, async () => {
  await heading('Active');
  await shot('empty');
  await addRecipe();
  await sees('Stir, every day');
  await shot('recipe');
  await startBatch(daysAgo(4), '2 kg cucumbers');
  await heading('Dill pickles');
  await sees('Day 4');
  await sees('Ready in 3 to 10 days');
  await fill('Add a note', 'Brine cloudy <b>tastes</b> good');
  await tap('Add note');
  await sees('Brine cloudy <b>tastes</b> good');
  await shot('batch');

  // Editing the recipe must not reach the batch.
  await tab('Recipes');
  await tap('Dill pickles 7 to 14 days Ferment', 'link');
  await tap('Edit recipe', 'link');
  await fill('Ingredients', 'Something else');
  await tap('Save recipe');
  await sees('Something else');

  await tab('Active');
  await page.getByRole('link', { name: /Dill pickles/ }).tap();
  await sees('2 kg cucumbers');
  await tap('Finish batch', 'link');
  await heading('Finish Dill pickles');
  await tap('4', 'radio');
  await fill('What would you change next time?', 'More garlic');
  await shot('finish');
  await tap('Move to Past');
  await sees('4 out of 5');
  await sees('4 days');
  await sees('2 kg cucumbers');
  await shot('past-batch');
  await tap('Past');
  await heading('Past');
  await shot('past');
  await page.locator('.rows a').tap();
  await tap('Make again', 'link');
  await sees('More garlic');
  assert.equal(await page.getByLabel('Ingredients', { exact: true }).inputValue(), '2 kg cucumbers');
  await tap('Start batch');
  await sees('Started today');
  await tab('Past');
  await page.locator('.rows a').tap();
  await tap('Move back to Active');
  await sees('Day 4');
  assert.deepEqual(errors, []);
});

test('the active page puts what is due first', options, async () => {
  await addRecipe({ name: 'Sourdough starter', ongoing: true, task: 'Feed' });
  await startBatch(daysAgo(112));
  await sees('Ongoing');
  await addRecipe({ name: 'Salami', kind: 'Cure', from: '30', to: '30', task: 'Turn', ingredients: '2 kg pork' });
  await startBatch(daysAgo(21));
  await sees('Ready in 9 days');
  await addRecipe();
  await startBatch(daysAgo(8));
  await sees('Ready, up to 6 days left');
  await tab('Active');
  await heading('Active');
  assert.deepEqual(await page.locator('.card-name').allTextContents(), ['Dill pickles', 'Salami', 'Sourdough starter']);
  await shot('active');
  await tab('Recipes');
  await page.getByLabel('Search recipes').fill('pork');
  assert.deepEqual(await page.locator('.rows .row-name').allTextContents(), ['Salami']);
  await page.getByLabel('Search recipes').fill('');
  await shot('recipes');
  await tap('Cures', 'radio');
  assert.deepEqual(await page.locator('.rows .row-name').allTextContents(), ['Salami']);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  assert.equal(wide, false);
  assert.deepEqual(errors, []);
});

test('says what is wrong, and keeps what was typed when the site is closed', options, async () => {
  await page.goto(`${address}#recipes/new`);
  await heading('New recipe');
  await tap('Save recipe');
  await sees('Give the recipe a name.');
  await fill('Name', 'Kimchi');
  await fill('From (days)', '9');
  await fill('To (days)', '3');
  await tap('Save recipe');
  await sees('The first number of days must not be larger than the second.');
  await page.reload();
  await heading('New recipe');
  assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), 'Kimchi');
  await tap('Cancel');
  await page.goto(`${address}#recipes/new`);
  await heading('New recipe');
  assert.equal(await page.getByLabel('Name', { exact: true }).inputValue(), '');
});

test('a batch can not start or end at an impossible time', options, async () => {
  await addRecipe();
  await startBatch(daysAgo(-2));
  await sees("The start date can't be in the future.");
  await fill('Start date', daysAgo(5));
  await tap('Start batch');
  await sees('Day 5');
  await tap('Finish batch', 'link');
  await fill('End date', daysAgo(6));
  await tap('Move to Past');
  await sees("The end can't be before the start.");
  await fill('End date', daysAgo(1));
  await tap('Move to Past');
  await sees('4 days');
});

test('notes and recipes can be removed, and a note put back', options, async () => {
  await addRecipe();
  await startBatch(daysAgo(1));
  await fill('Add a note', 'First');
  await tap('Add note');
  await page.getByRole('button', { name: /^Remove note/ }).tap();
  await page.getByText('Note removed.').waitFor();
  assert.equal(await page.locator('.log li').count(), 0);
  await tap('Undo');
  await sees('First');
  await tab('Recipes');
  await page.locator('.rows a').tap();
  await tap('Delete recipe');
  await tap('Yes, delete it');
  await sees('No recipes yet.');
  await tab('Active');
  await page.locator('.card').tap();
  await sees('First');
  await tap('Delete batch');
  await tap('Yes, delete it');
  await sees('Nothing is fermenting or curing right now.');
});

test('a backup holds everything and puts it back', options, async () => {
  await addRecipe();
  await startBatch(daysAgo(3));
  await sees('Day 3');
  await page.goto(`${address}#settings`);
  await heading('Settings');
  await shot('settings');
  const [download] = await Promise.all([page.waitForEvent('download'), tap('Export backup')]);
  const file = await readFile(await download.path());
  const choose = (buffer) => page.locator('#restore-file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer });
  await tab('Active');
  await page.locator('.card').tap();
  await tap('Delete batch');
  await tap('Yes, delete it');
  await heading('Active');
  await page.goto(`${address}#settings`);
  await choose(Buffer.from('{}'));
  await sees("This file isn't a complete backup from this site. Nothing was changed.");
  await choose(file);
  await tap('Yes, replace everything');
  await sees('Restored 1 recipe and 1 batch.');
  await tab('Active');
  await sees('Day 3');
  assert.deepEqual(errors, []);
});

test('opens and saves without a connection', options, async () => {
  await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready;
    if (active.state !== 'activated') await new Promise((done) => active.addEventListener('statechange', done));
  });
  await page.context().setOffline(true);
  await page.reload();
  await heading('Active');
  await addRecipe();
  await startBatch(daysAgo(2));
  await sees('Day 2');
  await page.reload();
  await sees('Day 2');
});

test('fills in a recipe from a link, to be changed before saving', options, async () => {
  // A stand-in helper at the site's own address. Stored files would bypass it.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  const own = await context.newPage();
  own.setDefaultTimeout(5000);
  await own.route('**/js/helper-address.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "export const HELPER_ADDRESS = '/helper';" }));
  let reply = { status: 502, json: { error: 'page' } };
  await own.route('**/helper/recipe?*', (route) => route.fulfill(reply));
  const press = (name, role = 'button') => own.getByRole(role, { name, exact: true }).tap();
  await own.goto(`${address}#recipes/new`);
  await press('Fill in from a link', 'link');
  await own.getByLabel('Link to the recipe').fill('https://example.com/kraut');
  await press('Read recipe');
  await own.getByText(/didn't let the page be read/).waitFor();
  if (process.env.SHOTS) await own.screenshot({ path: `${process.env.SHOTS}/link.png` });
  reply = { status: 200, json: { data: [JSON.stringify({ '@type': 'Recipe', name: 'Kraut', recipeIngredient: ['1 cabbage', '20 g salt'], recipeInstructions: 'Shred and pack.', totalTime: 'P21D' })] } };
  await press('Read recipe');
  await own.getByText(/^Filled in from the link/).waitFor();
  assert.equal(await own.getByLabel('Ingredients', { exact: true }).inputValue(), '1 cabbage\n20 g salt');
  if (process.env.SHOTS) await own.screenshot({ path: `${process.env.SHOTS}/filled.png`, fullPage: true });
  await own.getByLabel('Name', { exact: true }).fill('My kraut');
  await press('Save recipe');
  await own.getByRole('heading', { level: 1, name: 'My kraut' }).waitFor();
  await own.getByText('21 days').waitFor();
  await context.close();
});
