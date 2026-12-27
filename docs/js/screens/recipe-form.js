import { emptyRecipe, KINDS, readRange } from '../core/recipes.js';
import { readTasks } from '../core/tasks.js';
import { button, make } from '../dom.js';
import { goBack, goInstead } from '../router.js';
import { areaField, choiceField, errorPlace, textField, timeFields } from './fields.js';
import { hasHelper, LINK_DRAFT } from './link.js';
import { missingScreen, once, title, trySave } from './parts.js';
import { taskFields } from './task-fields.js';

// Returns { fields } ready to save, or { error }.
function check(typed) {
  const name = typed.name.trim();
  if (!name) return { error: 'Give the recipe a name.' };
  const range = readRange(typed.ongoing, typed.minDays, typed.maxDays);
  if (range.error) return range;
  const { tasks, error } = readTasks(typed.tasks);
  if (error) return { error };
  return { fields: { ...typed, name, ...range, tasks } };
}

export const recipeFormScreen = (store, drafts) => async ({ id, options }) => {
  const saved = id ? await store.recipe(id) : null;
  if (id && !saved) return missingScreen('recipe', 'recipes');
  const isFromLink = !id && options.get('from') === 'link';
  const draftName = isFromLink ? LINK_DRAFT : `recipe-${id ?? 'new'}`;
  const start = { ...emptyRecipe(), ...saved, ...drafts.read(draftName) };

  const name = textField('Name', start.name, { maxlength: '100' });
  const kind = choiceField('Kind', KINDS, start.kind);
  const ingredients = areaField('Ingredients', start.ingredients, { hint: 'One on each line, with its amount.', rows: '6' });
  const method = areaField('Method', start.method, { rows: '8' });
  const time = timeFields(start);
  const tasks = taskFields(start.tasks);
  const notes = areaField('Notes', start.notes, { rows: '3' });
  const error = errorPlace();
  const problem = make('div');
  const read = () => ({
    name: name.input.value, kind: kind.read(), ingredients: ingredients.input.value, method: method.input.value,
    ...time.read(), tasks: tasks.read(), notes: notes.input.value,
  });

  const save = once(async () => {
    const { fields, error: wrong } = check(read());
    error.show(wrong);
    if (wrong) return;
    const now = new Date().toISOString();
    const recipe = { id: id ?? crypto.randomUUID(), createdAt: saved?.createdAt ?? now, updatedAt: now, ...fields };
    if (!(await trySave(store, problem, () => store.saveRecipe(recipe)))) return;
    drafts.clear(draftName);
    if (id) goBack(`recipes/${id}`);
    else goInstead(`recipes/${recipe.id}`);
  });

  return {
    tabs: false,
    content: make('form', {
      novalidate: true,
      oninput: () => drafts.write(draftName, read()),
      onsubmit: (event) => { event.preventDefault(); save(); },
    },
      button('Cancel', () => { drafts.clear(draftName); goBack('recipes'); }, 'back'),
      title(id ? 'Edit recipe' : 'New recipe'),
      isFromLink ? make('p', { class: 'banner' }, 'Filled in from the link. Check the amounts and times against the page before you save.') : null,
      hasHelper && !id && !isFromLink ? make('a', { class: 'button secondary', href: '#recipes/link' }, 'Fill in from a link') : null,
      name.element, kind.element, ingredients.element, method.element, time.element, tasks.element, notes.element,
      id ? make('p', { class: 'muted' }, "Batches you've already started won't change.") : null,
      error.element, problem,
      make('button', { type: 'submit', class: 'button' }, 'Save recipe')),
  };
};
