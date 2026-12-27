// Starting a batch, from a recipe or from a past batch, and changing one.
import { isDay, showDay } from '../core/dates.js';
import { makePhoto } from '../core/photos.js';
import { copyOfRecipe, readRange } from '../core/recipes.js';
import { nextDays, readTasks } from '../core/tasks.js';
import { button, make } from '../dom.js';
import { goBack, goInstead } from '../router.js';
import { areaField, dayField, errorPlace, textField, timeFields } from './fields.js';
import { missingScreen, once, title, trySave } from './parts.js';
import { photoField } from './photos.js';
import { taskFields } from './task-fields.js';

function form({ store, drafts, draftName, heading, saveText, before = null, isNew = false, batch, today, after, cancelTo, tab }) {
  const start = { ...batch.recipe, name: batch.name, startedOn: batch.startedOn, ...drafts.read(draftName) };
  const last = batch.finishedOn ?? today;

  const name = textField('Name', start.name, { maxlength: '100' });
  const startedOn = dayField('Start date', start.startedOn, { max: last });
  const time = timeFields(start);
  const tasks = taskFields(start.tasks);
  const ingredients = areaField('Ingredients', start.ingredients, { hint: 'Changes here are for this batch only.', rows: '6' });
  const method = areaField('Method', start.method, { rows: '6' });
  const photo = isNew ? photoField('before') : null;
  const error = errorPlace();
  const problem = make('div');
  const readForm = () => ({
    name: name.input.value, startedOn: startedOn.input.value, ...time.read(),
    ingredients: ingredients.input.value, method: method.input.value, tasks: tasks.read(),
  });

  const save = once(async () => {
    const typed = readForm();
    const range = readRange(typed.ongoing, typed.minDays, typed.maxDays);
    const read = readTasks(typed.tasks);
    let wrong = range.error ?? read.error;
    if (!isDay(typed.startedOn)) wrong = 'Choose a start date.';
    else if (typed.startedOn > last) {
      wrong = batch.finishedOn ? `The start can't be after the end, ${showDay(last)}.` : "The start date can't be in the future.";
    }
    if (typed.name.trim() === '') wrong = 'Give the batch a name.';
    error.show(wrong);
    if (wrong) return;
    const { ingredients: amounts, method: steps, ongoing } = typed;
    const changed = {
      ...batch,
      name: typed.name.trim(),
      startedOn: typed.startedOn,
      recipe: { ...batch.recipe, ingredients: amounts, method: steps, ongoing, ...range, tasks: read.tasks },
    };
    const data = photo?.read() ?? null;
    changed.next = nextDays(changed, today, isNew ? null : batch);
    if (!(await trySave(store, problem, () => store.saveBatch(changed, data && makePhoto(batch.id, 'before', data))))) return;
    drafts.clear(draftName);
    after(changed);
  });

  return {
    tabs: false,
    tab,
    content: make('form', {
      novalidate: true,
      oninput: () => drafts.write(draftName, readForm()),
      onsubmit: (event) => { event.preventDefault(); save(); },
    },
      button('Cancel', () => { drafts.clear(draftName); goBack(cancelTo); }, 'back'),
      title(heading), before,
      name.element, startedOn.element, photo?.element, time.element, tasks.element, ingredients.element, method.element,
      error.element, problem,
      make('button', { type: 'submit', class: 'button' }, saveText)),
  };
}

const newBatch = ({ name, recipe, recipeId, today }) => ({
  id: crypto.randomUUID(), recipeId, name, recipe: copyOfRecipe(recipe), startedOn: today,
  next: {}, log: [], finishedOn: null, outcome: null, rating: null, nextTime: '',
});

export const startScreen = (store, drafts, today) => async ({ options }) => {
  const fromBatch = options.has('batch');
  const id = options.get(fromBatch ? 'batch' : 'recipe') ?? '';
  const source = await (fromBatch ? store.batch(id) : store.recipe(id));
  if (!source) return missingScreen(fromBatch ? 'batch' : 'recipe', 'recipes');
  const batch = fromBatch
    ? newBatch({ name: source.name, recipe: source.recipe, recipeId: source.recipeId, today: today() })
    : newBatch({ name: source.name, recipe: source, recipeId: id, today: today() });
  const tip = fromBatch && source.nextTime.trim() !== ''
    ? make('div', { class: 'panel' }, make('h2', {}, 'You wrote for next time'), make('p', { class: 'typed' }, source.nextTime))
    : null;
  return form({
    store, drafts, batch, today: today(), before: tip, isNew: true,
    draftName: `start-${id}`, heading: 'Start a batch', saveText: 'Start batch',
    after: ({ id: started }) => goInstead(`active/${started}`), cancelTo: 'recipes', tab: 'recipes',
  });
};

export const batchEditScreen = (store, drafts, today) => async ({ id }) => {
  const batch = await store.batch(id);
  if (!batch) return missingScreen('batch', 'active');
  return form({
    store, drafts, batch, today: today(),
    draftName: `batch-${id}`, heading: 'Change batch', saveText: 'Save changes',
    after: () => goBack(`active/${id}`), cancelTo: `active/${id}`, tab: 'active',
  });
};
