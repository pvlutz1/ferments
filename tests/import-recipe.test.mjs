import assert from 'node:assert/strict';
import { test } from 'node:test';
import { daysIn, readLink, readRecipe } from '../docs/js/core/import-recipe.js';

const LINK = 'https://example.com/pickles';
const read = (value) => readRecipe([typeof value === 'string' ? value : JSON.stringify(value)], LINK);

test('reads a recipe among the other data of a page, with sections', () => {
  const recipe = read({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebPage', name: 'Blog' },
      {
        '@type': ['Recipe'], name: 'Mom&#39;s Dill &amp; Garlic Pickles', totalTime: 'P7DT30M', recipeYield: ['2', '2 jars'],
        recipeIngredient: ['1 kg cucumbers', '&frac12; cup  salt', '<b>dill</b>'],
        recipeInstructions: [
          { '@type': 'HowToSection', name: 'Brine', itemListElement: [{ '@type': 'HowToStep', name: 'Mix', text: 'Mix salt and water.' }] },
          { '@type': 'HowToStep', text: '<p>Pack the jar.</p>' },
        ],
      },
    ],
  });
  assert.equal(recipe.name, "Mom's Dill & Garlic Pickles");
  assert.equal(recipe.ingredients, '1 kg cucumbers\n½ cup salt\ndill');
  assert.equal(recipe.method, 'Brine:\nMix salt and water.\nPack the jar.');
  assert.deepEqual([recipe.kind, recipe.minDays, recipe.maxDays, recipe.ongoing], ['ferment', 7, 7, false]);
  assert.equal(recipe.notes, 'Makes: 2 jars\nFrom: https://example.com/pickles');
});

test('reads other ways of writing it', () => {
  const recipe = read([{
    '@type': 'http://schema.org/Recipe', name: 'Pancetta', recipeIngredient: 'pork belly\nPrague powder', totalTime: 'PT45M',
    recipeInstructions: '<ol><li>Rub.</li><li>Hang.</li></ol>',
  }]);
  assert.deepEqual([recipe.kind, recipe.minDays, recipe.ingredients, recipe.method], ['cure', null, 'pork belly\nPrague powder', 'Rub.\nHang.']);
  assert.equal(read('{"@type":"Recipe","name":"Kraut","recipeInstructions":["Shred\n the cabbage."]}').method, 'Shred the cabbage.');
  assert.equal(read({ '@type': 'Recipe', name: 'Secure kraut', recipeIngredient: ['cabbage'] }).kind, 'ferment');
});

test('gives nothing for pages without a usable recipe', () => {
  for (const value of ['{broken', '{}', 'null', { '@type': 'Article', name: 'Recipe' }, { '@type': 'Recipe', name: 'Empty' }]) assert.equal(read(value), null);
  assert.equal(readRecipe([], LINK), null);
  assert.equal(readRecipe(undefined, LINK), null);
});

test('text that looks like HTML never becomes a tag', () => {
  assert.equal(read({ '@type': 'Recipe', name: 'A', recipeIngredient: ['&lt;script&gt;x&lt;/script&gt; 5 &lt; 6'] }).ingredients, 'x 5 < 6');
});

test('reads days', () => {
  for (const [text, days] of [['P7D', 7], ['PT168H', 7], ['PT10080M', 7], ['P2W', 14], ['P1M', 30], ['PT23H', null], ['P0D', null], ['', null], [undefined, null], ['soon', null]]) {
    assert.equal(daysIn(text), days, text);
  }
});

test('finds the link in what was pasted', () => {
  assert.equal(readLink(' https://example.com/a?b=1 '), 'https://example.com/a?b=1');
  assert.equal(readLink('Try this: https://example.com/a'), 'https://example.com/a');
  assert.equal(readLink('example.com/a'), 'https://example.com/a');
  for (const text of ['', 'pickles', 'javascript:alert(1)', 'dill pickles.']) assert.equal(readLink(text), null);
});
