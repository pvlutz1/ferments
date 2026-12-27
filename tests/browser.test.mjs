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
  await sees('Stir, every day at 6:00 PM');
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
  await sees('Restored 1 recipe, 1 batch and 0 photos.');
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

test('data saved by version 1.1 is kept and gets reminder times', options, async () => {
  await page.goto('about:blank');
  await page.route(address, (route) => route.fulfill({ contentType: 'text/html', body: '<p>Old</p>' }));
  await page.goto(address);
  await page.evaluate(async (startedOn) => {
    await navigator.serviceWorker.getRegistrations().then((all) => Promise.all(all.map((one) => one.unregister())));
    await new Promise((done) => { indexedDB.deleteDatabase('ferments-site-data').onsuccess = done; });
    const database = await new Promise((done) => {
      const request = indexedDB.open('ferments-site-data', 1);
      request.onupgradeneeded = () => ['recipes', 'batches', 'settings'].forEach((name) => request.result.createObjectStore(name, { keyPath: 'id' }));
      request.onsuccess = () => done(request.result);
    });
    const recipe = { id: 'r', name: 'Old kraut', kind: 'ferment', ingredients: 'cabbage', method: '', ongoing: false, minDays: 7, maxDays: 14, tasks: [{ id: 't', name: 'Press', everyDays: 1 }], notes: '' };
    const saving = database.transaction(['recipes', 'batches'], 'readwrite');
    saving.objectStore('recipes').put(recipe);
    saving.objectStore('batches').put({ id: 'b', recipeId: 'r', name: 'Old kraut', recipe, startedOn, log: [{ id: 'n', on: startedOn, text: 'Salty' }], finishedOn: null, outcome: null, rating: null, nextTime: '' });
    await new Promise((done) => { saving.oncomplete = done; });
    database.close();
  }, daysAgo(5));
  await page.unroute(address);
  await page.goto(address);
  await heading('Active');
  await sees('Press: Old kraut');
  await sees('Today at 6:00 PM');
  await page.locator('.card').tap();
  await sees('Salty');
  await sees('Press, every day at 6:00 PM');
  assert.deepEqual(errors, []);
});

test('tasks are ticked off, put back, and done ahead', options, async () => {
  await addRecipe();
  await startBatch(daysAgo(3));
  await sees('Day 3');
  await addRecipe({ name: 'Salami', kind: 'Cure', from: '30', to: '40', task: 'Turn' });
  await startBatch(daysAgo(2));
  await sees('Day 2');
  await tab('Active');
  await sees('Turn: Salami');
  await shot('due');
  await tap('Done: Turn, Salami');
  await sees('Undo');
  assert.equal(await page.locator('.tick').count(), 1);
  await tap('Undo');
  await page.locator('.tick').nth(1).waitFor();
  await tap('Done: Turn, Salami');
  await tap('Done: Stir, Dill pickles');
  await sees('All done.');
  await tab('Active');
  await page.locator('.card').first().tap();
  await page.getByText(/^Next: /).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Done today' }).count(), 0); // it was just done
  await tap('Change dates or recipe', 'link');
  await fill('Remind at', '08:30');
  await shot('batch-form');
  await tap('Save changes');
  await sees('Stir, every day at 8:30 AM');
  assert.deepEqual(errors, []);
});

test('reminders are turned on, follow changes, and are turned off', options, async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
  const own = await context.newPage();
  own.setDefaultTimeout(5000);
  await own.addInitScript(() => {
    let subscription = null;
    const manager = {
      getSubscription: async () => subscription,
      subscribe: async () => {
        subscription = { toJSON: () => ({ endpoint: 'https://web.push.apple.com/a', keys: {} }), unsubscribe: async () => { subscription = null; } };
        return subscription;
      },
    };
    Object.defineProperty(navigator.serviceWorker, 'ready', { get: () => Promise.resolve({ pushManager: manager }) });
  });
  await own.route('**/js/helper-address.js', (route) => route.fulfill({ contentType: 'text/javascript', body: "export const HELPER_ADDRESS = '/helper';" }));
  const calls = [];
  let isDown = false;
  await own.route('**/helper/**', (route) => {
    const request = route.request();
    calls.push([request.method(), request.url().replace(/.*helper/, ''), request.postDataJSON()]);
    if (isDown) return route.abort();
    return route.fulfill({ json: { publicKey: 'BAAA', gone: false, sent: true } });
  });
  const press = (name, role = 'button') => own.getByRole(role, { name, exact: true }).tap();
  await own.goto(`${address}#recipes/new`);
  await own.getByLabel('Name', { exact: true }).fill('Starter');
  await press('Add a task');
  await own.getByLabel('Task', { exact: true }).fill('Feed');
  await own.getByLabel('Every (days)', { exact: true }).fill('2');
  await press('Save recipe');
  await press('Start a batch', 'link');
  await own.getByLabel('Start date', { exact: true }).fill(daysAgo(1));
  await press('Start batch');
  await own.getByText('Day 1', { exact: true }).waitFor();
  assert.deepEqual(calls, []); // nothing leaves the phone before reminders are on
  await own.goto(`${address}#settings`);
  await press('Turn on reminders');
  await own.getByText(/^Reminders are on\./).waitFor();
  if (process.env.SHOTS) await own.screenshot({ path: `${process.env.SHOTS}/reminders.png`, fullPage: true });
  const [method, path, body] = calls.at(-1);
  assert.deepEqual([method, path, body.items.map(({ text, time }) => [text, time])], ['PUT', '/reminders', [['Feed: Starter', '18:00']]]);
  assert.equal(body.device, calls[0][2].device);
  await press('Send a test notification');
  await own.getByText(/^Sent\./).waitFor();

  isDown = true;
  await own.goto(`${address}#active`);
  await own.locator('.card').tap();
  await press('Done today');
  await own.waitForTimeout(300);
  isDown = false;
  const before = calls.length;
  await own.evaluate(() => window.dispatchEvent(new Event('online')));
  await own.waitForTimeout(300);
  assert.equal(calls.length, before + 1); // what couldn't be sent is sent later

  await own.goto(`${address}#settings`);
  await press('Turn off reminders');
  await own.getByRole('button', { name: 'Turn on reminders' }).waitFor();
  assert.ok(calls.some(([one]) => one === 'DELETE'));
  await context.close();
});

// A picture like one from a phone camera: 4032 by 3024, in one color.
const cameraPhoto = (color) => page.evaluate(async (fill) => {
  const canvas = new OffscreenCanvas(4032, 3024);
  const pen = canvas.getContext('2d');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, 4032, 3024);
  const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg' })).arrayBuffer());
  return btoa(bytes.reduce((text, byte) => text + String.fromCharCode(byte), ''));
}, color).then((text) => ({ name: 'IMG.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(text, 'base64') }));

test('a batch has a photo from before and after, also in the backup', options, async () => {
  const [green, brown] = [await cameraPhoto('#5a8f3c'), await cameraPhoto('#8a5a2c')];
  await addRecipe();
  await tap('Start a batch', 'link');
  await fill('Start date', daysAgo(6));
  await page.getByLabel('Before photo').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no') });
  await sees("That photo couldn't be read. Try another one.");
  await page.getByLabel('Before photo').setInputFiles(green);
  await page.locator('.photo img').waitFor();
  await shot('photo-start');
  await tap('Start batch');
  await sees('Day 6');
  await page.locator('.photo img').waitFor();
  const size = await page.locator('.photo img').evaluate(async (image) => { await image.decode(); return [image.naturalWidth, image.naturalHeight]; });
  assert.deepEqual(size, [1400, 1050]);
  await tap('Finish batch', 'link');
  await page.getByLabel('After photo').setInputFiles(brown);
  await page.locator('.photo img').waitFor();
  await tap('Move to Past');
  await sees('Before and after');
  assert.equal(await page.locator('.photo').count(), 2);
  await shot('photos');
  await tap('Show the after photo larger');
  await page.locator('dialog[open] img').waitFor();
  await tap('Close');
  await tap('Remove the before photo');
  await page.getByText('Photo removed.').waitFor();
  assert.equal(await page.locator('.photo').count(), 1);
  await tap('Undo');
  await page.locator('.photo').nth(1).waitFor();

  await page.goto(`${address}#settings`);
  await page.getByText(/^Your 1 recipe, 1 batch and 2 photos/).waitFor();
  const [download] = await Promise.all([page.waitForEvent('download'), tap('Export backup')]);
  const file = await readFile(await download.path());
  await tab('Past');
  await page.locator('.rows a').tap();
  await tap('Delete batch');
  await tap('Yes, delete it');
  await heading('Past');
  await page.goto(`${address}#settings`);
  await page.getByText(/^Your 1 recipe, 0 batches and 0 photos/).waitFor();
  await page.locator('#restore-file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: file });
  await tap('Yes, replace everything');
  await sees('Restored 1 recipe, 1 batch and 2 photos.');
  await tab('Past');
  await page.locator('.rows a').tap();
  await page.locator('.photo').nth(1).waitFor();
  await page.reload();
  await page.locator('.photo').nth(1).waitFor();
  assert.deepEqual(errors, []);
});
