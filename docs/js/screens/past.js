import { dayNumber, OUTCOMES, pastBatches } from '../core/batches.js';
import { countDays, showDay } from '../core/dates.js';
import { make } from '../dom.js';
import { icon } from '../icons.js';
import { kindTag, title } from './parts.js';

const detail = (batch) => [
  `${countDays(dayNumber(batch))}, finished ${showDay(batch.finishedOn)}`,
  batch.outcome === 'discarded' ? OUTCOMES.discarded : null,
  batch.rating === null ? null : `Rated ${batch.rating} out of 5`,
].filter(Boolean).join('. ');

export const pastScreen = (store) => async () => {
  const past = pastBatches(await store.batches());
  return {
    keepScroll: true,
    content: make('div', {}, title('Past'),
      past.length > 0
        ? make('ul', { class: 'rows' }, past.map((batch) => make('li', {},
          make('a', { href: `#active/${batch.id}` },
            make('span', { class: 'row-text' },
              make('span', { class: 'row-name' }, batch.name),
              make('span', { class: 'row-detail' }, detail(batch))),
            kindTag(batch.recipe.kind), icon('forward')))))
        : make('div', { class: 'panel' }, make('p', {}, 'No finished batches yet.'),
          make('p', { class: 'muted' }, 'When you finish a batch, it moves here with its recipe, dates and notes.'))),
  };
};
