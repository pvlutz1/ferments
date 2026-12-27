// The tasks that are due, with a tap to tick each one off.
import { countDays, daysBetween, showTime } from '../core/dates.js';
import { dueTasks, tickTask } from '../core/tasks.js';
import { button, make } from '../dom.js';
import { once, trySave } from './parts.js';

const whenText = ({ dueOn, task }, today) => {
  const late = daysBetween(dueOn, today);
  if (late > 0) return `${countDays(late)} late`;
  return task.time ? `Today at ${showTime(task.time)}` : 'Today';
};

// Shows itself again after a change. Only the tasks of the given batches.
export function dueSection(store, batches, today) {
  const section = make('section', { class: 'due' });
  const problem = make('div');
  let current = batches;
  let done = null;

  async function save(batch) {
    if (!(await trySave(store, problem, () => store.saveBatch(batch)))) return false;
    current = current.map((one) => (one.id === batch.id ? batch : one));
    return true;
  }

  function show() {
    const due = dueTasks(current, today());
    section.hidden = due.length === 0 && !done;
    section.replaceChildren(
      make('h2', {}, 'Due today'),
      due.length === 0 ? make('p', { class: 'muted' }, 'All done.') : '',
      make('ul', {}, due.map((item) => make('li', {}, make('button', {
        type: 'button', class: 'tick', 'aria-label': `Done: ${item.task.name}, ${item.batch.name}`,
        onclick: once(async () => {
          if (!(await save(tickTask(item.batch, item.task.id, today())))) return;
          done = item;
          show();
        }),
      },
        make('span', { class: 'tick-box', 'aria-hidden': 'true' }),
        make('span', { class: 'row-text' },
          make('span', { class: 'row-name' }, `${item.task.name}: ${item.batch.name}`),
          make('span', { class: `row-detail${item.dueOn < today() ? ' is-late' : ''}` }, whenText(item, today()))))))),
      done ? make('p', { class: 'removed', role: 'status' }, `Done: ${done.task.name}, ${done.batch.name}. `,
        button('Undo', once(async () => {
          const now = current.find(({ id }) => id === done.batch.id);
          if (!(await save({ ...now, next: { ...now.next, [done.task.id]: done.dueOn } }))) return;
          done = null;
          show();
        }), 'link')) : '',
      problem);
  }
  show();
  return section;
}
