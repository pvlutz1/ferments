import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeBatches, dayNumber, dayText, notesInOrder, pastBatches, progress, readiness } from '../docs/js/core/batches.js';
import { batch } from './helpers.mjs';

test('counts from the start day, and stops at the end day', () => {
  assert.equal(dayText(batch(), '2026-03-01'), 'Started today');
  assert.equal(dayText(batch(), '2026-03-05'), 'Day 4');
  assert.equal(dayNumber(batch({ finishedOn: '2026-03-11', outcome: 'kept' }), '2026-06-01'), 10);
});

test('says when it is ready', () => {
  const at = (day, fields) => readiness(batch({}, fields), day);
  assert.deepEqual(at('2026-03-05'), { state: 'waiting', text: 'Ready in 3 to 10 days' });
  assert.deepEqual(at('2026-03-07'), { state: 'waiting', text: 'Ready in 1 to 8 days' });
  assert.deepEqual(at('2026-03-08'), { state: 'ready', text: 'Ready, up to 7 days left' });
  assert.deepEqual(at('2026-03-15'), { state: 'ready', text: 'Ready, last day of its time' });
  assert.deepEqual(at('2026-03-16'), { state: 'late', text: '1 day past its time' });
  assert.equal(at('2026-03-05', { minDays: 5, maxDays: 5 }).text, 'Ready in 1 day');
  assert.equal(at('2026-03-05', { ongoing: true, minDays: null, maxDays: null }).text, 'Ongoing');
  assert.equal(at('2026-03-05', { minDays: null, maxDays: null }).text, 'No set time');
});

test('progress stops at full, and is missing without a time', () => {
  assert.equal(progress(batch({}, { minDays: 8 }), '2026-03-05'), 0.5);
  assert.equal(progress(batch(), '2026-05-01'), 1);
  assert.equal(progress(batch({}, { minDays: null, maxDays: null }), '2026-03-05'), null);
});

test('active ones are in order of what is due, past ones newest first', () => {
  const list = [
    batch({ id: 'starter' }, { ongoing: true, minDays: null, maxDays: null }),
    batch({ id: 'salami' }, { minDays: 30, maxDays: 40 }),
    batch({ id: 'pickles' }),
    batch({ id: 'old', finishedOn: '2026-03-10', outcome: 'kept' }),
    batch({ id: 'new', finishedOn: '2026-04-10', outcome: 'kept' }),
  ];
  assert.deepEqual(activeBatches(list, '2026-03-05').map(({ id }) => id), ['pickles', 'salami', 'starter']);
  assert.deepEqual(pastBatches(list).map(({ id }) => id), ['new', 'old']);
});

test('notes are newest first, and later ones of a day come first', () => {
  const log = [['a', '2026-03-02'], ['b', '2026-03-04'], ['c', '2026-03-02']].map(([id, on]) => ({ id, on, text: id }));
  assert.deepEqual(notesInOrder({ log }).map(({ id }) => id), ['b', 'c', 'a']);
});
