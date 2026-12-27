import { taskText, timeText } from '../core/recipes.js';
import { make } from '../dom.js';
import { goInstead } from '../router.js';
import { backButton, deletePart, kindTag, missingScreen, textSection, title } from './parts.js';

export const tasksSection = (tasks) => (tasks.length === 0 ? null
  : make('section', {}, make('h2', {}, 'Regular tasks'),
    make('ul', { class: 'plain' }, tasks.map((task) => make('li', {}, taskText(task))))));

export const recipeScreen = (store) => async ({ id }) => {
  const recipe = await store.recipe(id);
  if (!recipe) return missingScreen('recipe', 'recipes');
  return {
    content: make('div', {},
      backButton('Recipes', 'recipes'),
      title(recipe.name),
      make('p', { class: 'facts' }, kindTag(recipe.kind), ` ${timeText(recipe)}`),
      make('a', { class: 'button', href: `#start?recipe=${id}` }, 'Start a batch'),
      textSection('Ingredients', recipe.ingredients),
      textSection('Method', recipe.method),
      tasksSection(recipe.tasks),
      textSection('Notes', recipe.notes),
      make('a', { class: 'button secondary', href: `#recipes/${id}/edit` }, 'Edit recipe'),
      deletePart(store, {
        noun: 'recipe',
        question: 'Delete this recipe? Your batches keep their own copy of it.',
        remove: () => store.deleteRecipe(id),
        after: () => goInstead('recipes'),
      })),
  };
};
