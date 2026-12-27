import assert from 'node:assert/strict';
import { test } from 'node:test';
import { copyOfRecipe, findRecipes, readEvery, readRange, taskText, timeText } from '../docs/js/core/recipes.js';
import { recipe } from './helpers.mjs';

test('reads the usual time', () => {
  assert.deepEqual(readRange(false, '7', '14'), { minDays: 7, maxDays: 14 });
  assert.deepEqual(readRange(false, '7', ''), { minDays: 7, maxDays: 7 });
  assert.deepEqual(readRange(false, '', '14'), { minDays: 14, maxDays: 14 });
  assert.deepEqual(readRange(false, '', ''), { minDays: null, maxDays: null });
  assert.deepEqual(readRange(true, '7', '14'), { minDays: null, maxDays: null });
  for (const [min, max] of [['14', '7'], ['0', '5'], ['1.5', '3'], ['-1', '3'], ['a', ''], ['1', '9999']]) {
    assert.ok(readRange(false, min, max).error, `${min} to ${max}`);
  }
});

test('reads how often a task comes', () => {
  assert.equal(readEvery('2'), 2);
  for (const text of ['', '0', '366', 'x', '1.5']) assert.equal(readEvery(text), null);
});

test('words for times and tasks', () => {
  assert.equal(timeText(recipe()), '7 to 14 days');
  assert.equal(timeText(recipe({ minDays: 1, maxDays: 1 })), '1 day');
  assert.equal(timeText(recipe({ ongoing: true, minDays: null, maxDays: null })), 'Ongoing');
  assert.equal(timeText(recipe({ minDays: null, maxDays: null })), 'No set time');
  assert.equal(taskText({ name: 'Turn', everyDays: 2 }), 'Turn, every 2 days');
  assert.equal(taskText({ name: 'Stir', everyDays: 1 }), 'Stir, every day');
});

test('finds by name, ingredient and kind, in order of name', () => {
  const list = [recipe({ name: 'Salami', kind: 'cure', ingredients: 'pork' }), recipe(), recipe({ name: 'beet kvass', ingredients: 'beets' })];
  const names = (looking) => findRecipes(list, looking).map(({ name }) => name);
  assert.deepEqual(names(), ['beet kvass', 'Dill pickles', 'Salami']);
  assert.deepEqual(names({ text: 'CUCUMBER dill' }), ['Dill pickles']);
  assert.deepEqual(names({ kind: 'cure' }), ['Salami']);
});

test('a copy does not change with the recipe', () => {
  const original = recipe();
  const copy = copyOfRecipe(original);
  original.tasks[0].name = 'Shake';
  assert.equal(copy.tasks[0].name, 'Stir');
  assert.equal(copy.id, undefined);
});
