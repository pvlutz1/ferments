import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dueTasks, firstDue, nextDays, readEvery, readTasks, remindersFor, tickTask } from '../docs/js/core/tasks.js';
import { batch } from './helpers.mjs';

const TURN = { id: 't2', name: 'Turn', everyDays: 3, time: null };

test('reads typed tasks', () => {
  assert.equal(readEvery('2'), 2);
  for (const text of ['', '0', '366', 'x', '1.5']) assert.equal(readEvery(text), null);
  assert.deepEqual(readTasks([{ id: 'a', name: ' Stir ', everyDays: '1', time: '18:00' }, { id: 'b', name: ' ', everyDays: 'x', time: '' }, { id: 'c', name: 'Turn', everyDays: '2', time: '' }]),
    { tasks: [{ id: 'a', name: 'Stir', everyDays: 1, time: '18:00' }, { id: 'c', name: 'Turn', everyDays: 2, time: null }] });
  assert.ok(readTasks([{ id: 'a', name: 'Stir', everyDays: '0', time: '' }]).error);
});

test('the first time is never in the past', () => {
  assert.equal(firstDue('2026-03-01', 1, '2026-03-01'), '2026-03-02');
  assert.equal(firstDue('2026-03-01', 1, '2026-03-20'), '2026-03-20');
  assert.equal(firstDue('2026-03-01', 3, '2026-03-05'), '2026-03-07');
  assert.equal(firstDue('2026-03-01', 3, '2026-03-07'), '2026-03-07');
});

test('ticking off counts from the day it was done', () => {
  const late = batch({ next: { t1: '2026-03-02', t2: '2026-03-04' } }, { tasks: [{ id: 't1', name: 'Stir', everyDays: 1, time: '18:00' }, TURN] });
  const done = tickTask(late, 't2', '2026-03-06');
  assert.deepEqual(done.next, { t1: '2026-03-02', t2: '2026-03-09' });
  assert.equal(late.next.t2, '2026-03-04');
});

test('a changed batch keeps the days of unchanged tasks', () => {
  const before = batch({ next: { t1: '2026-03-08' } });
  const added = batch({}, { tasks: [...before.recipe.tasks, TURN] });
  assert.deepEqual(nextDays(added, '2026-03-08', before), { t1: '2026-03-08', t2: '2026-03-10' });
  const slower = batch({}, { tasks: [{ ...before.recipe.tasks[0], everyDays: 4 }] });
  assert.deepEqual(nextDays(slower, '2026-03-08', before), { t1: '2026-03-09' });
  assert.deepEqual(nextDays(batch({ startedOn: '2026-03-07' }), '2026-03-07', before), { t1: '2026-03-08' });
});

test('lists what is due, late first, and leaves out finished batches', () => {
  const list = [
    batch({ id: 'today', next: { t1: '2026-03-05' } }), batch({ id: 'late', next: { t1: '2026-03-03' } }),
    batch({ id: 'later', next: { t1: '2026-03-06' } }), batch({ id: 'past', finishedOn: '2026-03-04', outcome: 'kept' }),
  ];
  assert.deepEqual(dueTasks(list, '2026-03-05').map((item) => item.batch.id), ['late', 'today']);
  assert.deepEqual(remindersFor(list).map(({ id }) => id), ['today/t1', 'late/t1', 'later/t1']);
  assert.deepEqual(remindersFor([batch()]), [{ id: 'b1/t1', text: 'Stir: Dill pickles', dueOn: '2026-03-02', time: '18:00' }]);
  assert.deepEqual(remindersFor([batch({ next: { t2: '2026-03-02' } }, { tasks: [TURN] })]), []);
});
