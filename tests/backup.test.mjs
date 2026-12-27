import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBackup, needsBackup, readBackup, SCHEMA_VERSION } from '../docs/js/core/backup.js';
import { fitSize, makePhoto } from '../docs/js/core/photos.js';
import { batch, recipe } from './helpers.mjs';

const NOW = '2026-03-20T12:00:00.000Z';
const full = () => makeBackup({
  recipes: [recipe()],
  batches: [
    batch({ log: [{ id: 'n1', on: '2026-03-03', text: 'Cloudy' }] }),
    batch({ id: 'b2', finishedOn: '2026-03-11', outcome: 'kept', rating: 4, nextTime: 'More dill' }),
  ],
  photos: [makePhoto('b2', 'after', new Uint8Array([0xff, 0xd8, 0, 255, 7]).buffer)],
}, NOW);

test('reads back what it made', () => {
  const { recipes, batches, exportedAt } = full();
  const { photos, ...others } = readBackup(JSON.stringify(full()));
  assert.deepEqual(others, { recipes, batches, exportedAt });
  assert.deepEqual(photos.map(({ data, ...photo }) => photo), [{ id: 'b2/after', batchId: 'b2', moment: 'after', type: 'image/jpeg' }]);
  assert.deepEqual([...new Uint8Array(photos[0].data)], [0xff, 0xd8, 0, 255, 7]);
});

test('refuses damaged and newer files', () => {
  const refuses = (change, code = 'damaged') => {
    const file = full();
    change(file);
    assert.throws(() => readBackup(JSON.stringify(file)), { code });
  };
  assert.throws(() => readBackup('{"format":'), { code: 'damaged' });
  assert.throws(() => readBackup('null'), { code: 'damaged' });
  refuses((file) => { file.format = 'workout-site-backup'; });
  refuses((file) => { file.schemaVersion = SCHEMA_VERSION + 1; }, 'newer');
  refuses((file) => { delete file.batches; });
  refuses((file) => { file.recipes.push(file.recipes[0]); });
  refuses((file) => { file.recipes[0].kind = 'constructor'; });
  refuses((file) => { file.recipes[0].minDays = 20; });
  refuses((file) => { file.recipes[0].tasks[0].everyDays = 0; });
  refuses((file) => { file.recipes[0].tasks[0].time = '25:00'; });
  refuses((file) => { delete file.batches[0].next.t1; });
  refuses((file) => { file.batches[0].startedOn = '2026-02-30'; });
  refuses((file) => { file.batches[0].log[0].text = 5; });
  refuses((file) => { file.batches[0].outcome = 'kept'; });
  refuses((file) => { file.batches[1].finishedOn = '2026-02-01'; });
  refuses((file) => { file.batches[1].rating = 6; });
  refuses((file) => { delete file.photos; });
  refuses((file) => { file.photos[0].batchId = 'gone'; });
  refuses((file) => { file.photos[0].moment = 'during'; });
  refuses((file) => { file.photos[0].data = '%%'; });
  refuses((file) => { file.photos[0].data = btoa('<svg>'); });
  refuses((file) => { file.photos.push(file.photos[0]); });
});

test('reminds after two weeks with changes that no backup holds', () => {
  const firstChangeAt = '2026-03-01T12:00:00.000Z';
  assert.equal(needsBackup({ firstChangeAt: null, changedAt: null, backedUpAt: null }, NOW), false);
  assert.equal(needsBackup({ firstChangeAt, changedAt: firstChangeAt, backedUpAt: null }, NOW), true);
  assert.equal(needsBackup({ firstChangeAt, changedAt: firstChangeAt, backedUpAt: '2026-03-02T12:00:00.000Z' }, NOW), false);
  assert.equal(needsBackup({ firstChangeAt, changedAt: NOW, backedUpAt: '2026-03-15T12:00:00.000Z' }, NOW), false);
  assert.equal(needsBackup({ firstChangeAt, changedAt: NOW, backedUpAt: '2026-03-02T12:00:00.000Z' }, NOW), true);
});

test('brings a backup of version 1 up to date', () => {
  const file = full();
  file.schemaVersion = 1;
  delete file.photos;
  file.recipes.forEach((one) => one.tasks.forEach((task) => { delete task.time; }));
  file.batches.forEach((one) => {
    delete one.next;
    one.recipe.tasks.forEach((task) => { delete task.time; });
  });
  const { recipes, batches, photos } = readBackup(JSON.stringify(file));
  assert.deepEqual(photos, []);
  assert.equal(recipes[0].tasks[0].time, '18:00');
  assert.equal(batches[0].recipe.tasks[0].time, '18:00');
  assert.match(batches[0].next.t1, /^\d{4}-\d\d-\d\d$/);
  file.batches[0].recipe = null;
  assert.throws(() => readBackup(JSON.stringify(file)), { code: 'damaged' });
});

test('photos are made smaller, never larger', () => {
  assert.deepEqual(fitSize(4032, 3024), { width: 1400, height: 1050 });
  assert.deepEqual(fitSize(3024, 4032), { width: 1050, height: 1400 });
  assert.deepEqual(fitSize(300, 200), { width: 300, height: 200 });
});
