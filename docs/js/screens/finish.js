// Finishing a batch, and correcting how a finished one turned out.
import { OUTCOMES } from '../core/batches.js';
import { isDay } from '../core/dates.js';
import { button, make } from '../dom.js';
import { goBack } from '../router.js';
import { areaField, choiceField, dayField, errorPlace } from './fields.js';
import { missingScreen, once, title, trySave } from './parts.js';

const RATINGS = { '': 'None', 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' };

export const finishScreen = (store, drafts, today) => async ({ id }) => {
  const batch = await store.batch(id);
  if (!batch) return missingScreen('batch', 'active');
  const draftName = `finish-${id}`;
  const start = {
    finishedOn: batch.finishedOn ?? today(), outcome: batch.outcome ?? 'kept',
    rating: String(batch.rating ?? ''), nextTime: batch.nextTime, ...drafts.read(draftName),
  };
  const finishedOn = dayField('End date', start.finishedOn, { min: batch.startedOn, max: today() });
  const outcome = choiceField('How did it end?', OUTCOMES, start.outcome);
  const rating = choiceField('Rating out of 5', RATINGS, start.rating);
  const nextTime = areaField('What would you change next time?', start.nextTime, { rows: '4' });
  const error = errorPlace();
  const problem = make('div');
  const read = () => ({
    finishedOn: finishedOn.input.value, outcome: outcome.read(), rating: rating.read(), nextTime: nextTime.input.value,
  });

  const save = once(async () => {
    const typed = read();
    let wrong = '';
    if (!isDay(typed.finishedOn)) wrong = 'Choose an end date.';
    else if (typed.finishedOn < batch.startedOn) wrong = "The end can't be before the start.";
    else if (typed.finishedOn > today()) wrong = "The end date can't be in the future.";
    error.show(wrong);
    if (wrong) return;
    const finished = { ...batch, ...typed, rating: typed.rating ? Number(typed.rating) : null };
    if (!(await trySave(store, problem, () => store.saveBatch(finished)))) return;
    drafts.clear(draftName);
    goBack(`active/${id}`);
  });

  return {
    tabs: false,
    content: make('form', {
      novalidate: true,
      oninput: () => drafts.write(draftName, read()),
      onsubmit: (event) => { event.preventDefault(); save(); },
    },
      button('Cancel', () => { drafts.clear(draftName); goBack(`active/${id}`); }, 'back'),
      title(batch.finishedOn ? 'Change result' : `Finish ${batch.name}`),
      finishedOn.element, outcome.element, rating.element, nextTime.element, error.element, problem,
      make('button', { type: 'submit', class: 'button' }, batch.finishedOn ? 'Save changes' : 'Move to Past')),
  };
};
