import { START_TIME } from '../core/tasks.js';
import { button, make } from '../dom.js';
import { icon } from '../icons.js';
import { textField } from './fields.js';

// The rows of regular tasks. Everything is text until it is saved.
export function taskFields(tasks) {
  const rows = make('div');
  function addRow({ id = crypto.randomUUID(), name = '', everyDays = 1, time = START_TIME } = {}) {
    const what = textField('Task', name, { placeholder: 'Stir, feed or turn', maxlength: '60' });
    const every = textField('Every (days)', everyDays, { inputmode: 'numeric', maxlength: '3' });
    const at = textField('Remind at', time ?? '', { type: 'time' });
    const row = make('div', { class: 'task-row', 'data-id': id }, what.element, every.element, at.element,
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
      const [name, everyDays, time] = [...row.querySelectorAll('input')].map((input) => input.value);
      return { id: row.dataset.id, name, everyDays, time };
    }),
  };
}
