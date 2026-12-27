import { emptyRecipe, KINDS, readEvery, readRange } from '../core/recipes.js';
import { button, make } from '../dom.js';
import { icon } from '../icons.js';
import { goBack, goInstead } from '../router.js';
import { areaField, choiceField, errorPlace, textField, timeFields } from './fields.js';
import { hasHelper, LINK_DRAFT } from './link.js';
import { missingScreen, once, title, trySave } from './parts.js';

// The rows of regular tasks. Everything is text until it is saved.
function taskFields(tasks) {
  const rows = make('div');
  function addRow({ id = crypto.randomUUID(), name = '', everyDays = 1 } = {}) {
    const what = textField('Task', name, { placeholder: 'Stir, feed or turn' });
    const every = textField('Every (days)', everyDays, { inputmode: 'numeric', maxlength: '3' });
    const row = make('div', { class: 'task-row', 'data-id': id }, what.element, every.element,
      make('button', {
        type: 'button', class: 'icon-button', 'aria-label': 'Remove task',
        onclick: () => {
          const form = row.closest('form');
          row.remove();
          form.dispatchEvent(new Event('input'));
        },
      }, icon('close')));
    rows.append(row);
    return what.input;
  }
  tasks.forEach(addRow);
  return {
    element: make('fieldset', {}, make('legend', {}, 'Regular tasks'), rows,
      button([icon('plus'), 'Add a task'], () => addRow().focus(), 'small-button')),
    read: () => [...rows.children].map((row) => {
      const [name, everyDays] = [...row.querySelectorAll('input')].map((input) => input.value);
      return { id: row.dataset.id, name, everyDays };
    }),
  };
}

// Returns { fields } ready to save, or { error }.
function check(typed) {
  const name = typed.name.trim();
  if (!name) return { error: 'Give the recipe a name.' };
  const range = readRange(typed.ongoing, typed.minDays, typed.maxDays);
  if (range.error) return range;
  const tasks = typed.tasks.filter((task) => task.name.trim() !== '')
    .map((task) => ({ id: task.id, name: task.name.trim(), everyDays: readEvery(task.everyDays) }));
  if (tasks.some(({ everyDays }) => everyDays === null)) return { error: 'Each task needs a whole number of days from 1 to 365.' };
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
