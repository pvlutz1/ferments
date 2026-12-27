import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeBackup, needsBackup, readBackup, SCHEMA_VERSION } from '../docs/js/core/backup.js';
import { batch, recipe } from './helpers.mjs';

const NOW = '2026-03-20T12:00:00.000Z';
const full = () => makeBackup({
  recipes: [recipe()],
  batches: [
    batch({ log: [{ id: 'n1', on: '2026-03-03', text: 'Cloudy' }] }),
    batch({ id: 'b2', finishedOn: '2026-03-11', outcome: 'kept', rating: 4, nextTime: 'More dill' }),
  ],
}, NOW);

test('reads back what it made', () => {
  const { recipes, batches, exportedAt } = full();
  assert.deepEqual(readBackup(JSON.stringify(full())), { recipes, batches, exportedAt });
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
  file.recipes.forEach((one) => one.tasks.forEach((task) => { delete task.time; }));
  file.batches.forEach((one) => {
    delete one.next;
    one.recipe.tasks.forEach((task) => { delete task.time; });
  });
  const { recipes, batches } = readBackup(JSON.stringify(file));
  assert.equal(recipes[0].tasks[0].time, '18:00');
  assert.equal(batches[0].recipe.tasks[0].time, '18:00');
  assert.match(batches[0].next.t1, /^\d{4}-\d\d-\d\d$/);
  file.batches[0].recipe = null;
  assert.throws(() => readBackup(JSON.stringify(file)), { code: 'damaged' });
});
