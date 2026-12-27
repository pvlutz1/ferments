// One batch, active or finished.
import { dayNumber, dayText, notesInOrder, OUTCOMES, readiness } from '../core/batches.js';
import { addDays, countDays, isDay, showDay } from '../core/dates.js';
import { taskText, timeText } from '../core/recipes.js';
import { nextDays, tickTask } from '../core/tasks.js';
import { button, make } from '../dom.js';
import { icon } from '../icons.js';
import { goInstead } from '../router.js';
import { areaField, dayField, errorPlace } from './fields.js';
import { backButton, deletePart, kindTag, missingScreen, once, textSection, title, trySave } from './parts.js';
import { photosSection } from './photos.js';
import { tasksSection } from './recipe.js';

export const ratingText = (rating) => (rating === null ? 'Not rated' : `${rating} out of 5`);

// Not when it was just done, because that would change nothing.
const canDoAhead = ({ next }, { id, everyDays }, today) => next[id] !== addDays(today, everyDays);

// The tasks of an active batch, with when each is next due.
function upcomingSection(store, batch, today) {
  const problem = make('div');
  const list = make('ul', { class: 'plain' }, batch.recipe.tasks.map((task) => make('li', { class: 'task' },
    make('div', {}, make('p', {}, taskText(task)), make('p', { class: 'log-day' }, `Next: ${showDay(batch.next[task.id])}`)),
    canDoAhead(batch, task, today()) ? button('Done today', once(async () => {
      const changed = tickTask(batch, task.id, today());
      if (await trySave(store, problem, () => store.saveBatch(changed))) goInstead(`active/${batch.id}?done=${Date.now()}`);
    }), 'small-button') : null)));
  return batch.recipe.tasks.length === 0 ? null
    : make('section', {}, make('h2', {}, 'Regular tasks'), list, problem);
}

const facts = (list) => make('dl', {}, list.map(([term, value]) =>
  make('div', {}, make('dt', {}, term), make('dd', {}, value))));

// The dated notes, with a form to add one. Shows itself again after a change.
function notesSection(store, drafts, first, today) {
  const draftName = `note-${first.id}`;
  const section = make('section', { class: 'notes' });
  const problem = make('div');
  let batch = first;

  async function change(log) {
    const changed = { ...await store.batch(batch.id), log };
    if (!(await trySave(store, problem, () => store.saveBatch(changed)))) return false;
    batch = changed;
    return true;
  }

  function show() {
    const text = areaField('Add a note', drafts.read(draftName) ?? '', { rows: '2' });
    const on = dayField('Date', today(), { max: today(), min: batch.startedOn });
    const error = errorPlace();
    text.input.addEventListener('input', () => drafts.write(draftName, text.input.value));
    const add = once(async () => {
      const typed = text.input.value.trim();
      const day = on.input.value;
      let wrong = '';
      if (!isDay(day) || day > today()) wrong = 'Choose a date up to today.';
      if (typed === '') wrong = 'Write a note first.';
      error.show(wrong);
      if (wrong) return;
      if (await change([...batch.log, { id: crypto.randomUUID(), on: day, text: typed }])) {
        drafts.clear(draftName);
        show();
      }
    });
    const remove = once(async (note) => {
      if (await change(batch.log.filter(({ id }) => id !== note.id))) {
        show();
        problem.replaceChildren(make('p', { class: 'removed', role: 'status' }, 'Note removed. ',
          button('Undo', once(async () => {
            if (await change([...batch.log, note])) show();
          }), 'link')));
      }
    });
    section.replaceChildren(
      make('h2', {}, 'Notes'),
      make('form', { novalidate: true, onsubmit: (event) => { event.preventDefault(); add(); } },
        text.element, make('div', { class: 'note-save' }, on.element, make('button', { type: 'submit', class: 'small-button' }, 'Add note')),
        error.element),
      problem,
      make('ul', { class: 'log' }, notesInOrder(batch).map((note) => make('li', {},
        make('div', {}, make('p', { class: 'log-day' }, showDay(note.on)), make('p', { class: 'typed' }, note.text)),
        make('button', { type: 'button', class: 'icon-button', 'aria-label': `Remove note of ${showDay(note.on)}`, onclick: () => remove(note) }, icon('close'))))));
  }
  show();
  return section;
}

export const batchScreen = (store, drafts, today) => async ({ id }) => {
  const batch = await store.batch(id);
  if (!batch) return missingScreen('batch', 'active');
  const photos = await store.photos(id);
  const isPast = batch.finishedOn !== null;
  const tab = isPast ? 'past' : 'active';
  const problem = make('div');
  const { recipe } = batch;

  const top = isPast
    ? [
      facts([
        ['Started', showDay(batch.startedOn)],
        ['Finished', showDay(batch.finishedOn)],
        ['Time', countDays(dayNumber(batch))],
        ['Result', OUTCOMES[batch.outcome]],
        ['Rating', ratingText(batch.rating)],
      ]),
      textSection('For next time', batch.nextTime),
      make('a', { class: 'button', href: `#start?batch=${id}` }, 'Make again'),
    ]
    : [
      make('div', { class: `status ${readiness(batch, today()).state}` },
        make('p', { class: 'status-day' }, dayText(batch, today())),
        make('p', {}, readiness(batch, today()).text)),
      facts([['Started', showDay(batch.startedOn)], ['Usual time', timeText(recipe)]]),
      make('a', { class: 'button', href: `#active/${id}/finish` }, 'Finish batch'),
    ];

  const reopen = once(async () => {
    const opened = { ...batch, finishedOn: null, outcome: null, next: nextDays(batch, today()) };
    if (await trySave(store, problem, () => store.saveBatch(opened))) goInstead(`active/${id}?opened=${Date.now()}`);
  });

  return {
    tab,
    content: make('div', {},
      backButton(isPast ? 'Past' : 'Active', tab),
      title(batch.name),
      make('p', { class: 'facts' }, kindTag(recipe.kind), recipe.name === batch.name ? null : ` ${recipe.name}`),
      top,
      isPast ? null : upcomingSection(store, batch, today),
      photosSection(store, batch, photos),
      notesSection(store, drafts, batch, today),
      textSection('Ingredients', recipe.ingredients),
      textSection('Method', recipe.method),
      isPast ? tasksSection(recipe.tasks) : null,
      textSection('Recipe notes', recipe.notes),
      isPast ? make('a', { class: 'button secondary', href: `#active/${id}/finish` }, 'Change result') : null,
      make('a', { class: 'button secondary', href: `#active/${id}/edit` }, 'Change dates or recipe'),
      isPast ? button('Move back to Active', reopen, 'button secondary') : null,
      problem,
      deletePart(store, {
        noun: 'batch',
        question: 'Delete this batch with its notes and photos?',
        remove: () => store.deleteBatch(id),
        after: () => goInstead(tab),
      })),
  };
};
