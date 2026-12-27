import { emptyRecipe } from '../docs/js/core/recipes.js';

export const recipe = (fields = {}) => ({
  ...emptyRecipe(), id: 'r1', name: 'Dill pickles', ingredients: '1 kg cucumbers\n35 g salt',
  minDays: 7, maxDays: 14, tasks: [{ id: 't1', name: 'Stir', everyDays: 1, time: '18:00' }],
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...fields,
});

export const batch = (fields = {}, recipeFields = {}) => ({
  id: 'b1', recipeId: 'r1', name: 'Dill pickles', recipe: recipe(recipeFields), startedOn: '2026-03-01',
  next: { t1: '2026-03-02' }, log: [], finishedOn: null, outcome: null, rating: null, nextTime: '', ...fields,
});
