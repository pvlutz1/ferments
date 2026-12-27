import { needsBackup } from '../core/backup.js';
import { activeBatches, dayText, progress, readiness } from '../core/batches.js';
import { make } from '../dom.js';
import { icon } from '../icons.js';
import { canRemind } from '../reminders.js';
import { dueSection } from './due.js';
import { kindTag, title } from './parts.js';

function progressBar(share) {
  // Widths come from a class, because the page allows no inline styles.
  return make('span', { class: `bar full-${Math.round(share * 20) * 5}`, 'aria-hidden': 'true' });
}

function card(batch, today) {
  const { state, text } = readiness(batch, today);
  const share = progress(batch, today);
  return make('li', {}, make('a', { class: `card ${state}`, href: `#active/${batch.id}` },
    make('span', { class: 'card-top' }, make('span', { class: 'card-name' }, batch.name), kindTag(batch.recipe.kind)),
    make('span', { class: 'card-day' }, dayText(batch, today)),
    share === null ? null : progressBar(share),
    make('span', { class: 'card-state' }, text)));
}

export const activeScreen = (store, today) => async () => {
  const [batches, status, reminders] = await Promise.all([store.batches(), store.status(), store.reminders()]);
  const active = activeBatches(batches, today());
  return {
    keepScroll: true,
    content: make('div', {},
      make('div', { class: 'title-row' }, title('Active'),
        make('a', { class: 'gear', href: '#settings', 'aria-label': 'Settings and backup' }, icon('gear'))),
      needsBackup(status, new Date().toISOString())
        ? make('a', { class: 'banner', href: '#settings' }, 'It has been a while since your last backup. Make one now.')
        : null,
      reminders.on && reminders.problem === 'lost'
        ? make('a', { class: 'banner', href: '#settings' }, 'Reminders have stopped. Tap here to turn them on again.') : null,
      reminders.on === null && canRemind() && active.some(({ recipe }) => recipe.tasks.length > 0)
        ? make('a', { class: 'banner', href: '#settings' }, 'Want a notification when a task is due? Turn on reminders.') : null,
      dueSection(store, active, today),
      active.length > 0
        ? make('ul', { class: 'cards' }, active.map((batch) => card(batch, today())))
        : make('div', { class: 'panel' },
          make('p', {}, 'Nothing is fermenting or curing right now.'),
          make('p', { class: 'muted' }, 'Batches start from a recipe. Open one and tap Start a batch.')),
      make('a', { class: 'button', href: '#recipes' }, active.length > 0 ? 'Start another batch' : 'Go to recipes')),
  };
};
