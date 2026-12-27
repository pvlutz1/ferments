// The Reminders part of Settings.
import { button, make } from '../dom.js';
import { canRemind } from '../reminders.js';
import { once } from './parts.js';

const PROBLEMS = {
  lost: 'The connection for notifications was lost. Turn reminders off and on again.',
  unsent: "Your last changes haven't reached the reminder service yet. The app tries again when you open it with a connection.",
};
const REFUSED = 'Notifications are blocked. On the iPhone, open Settings, then Notifications, then Ferments, and turn on Allow Notifications. Then come back here.';

export function remindersSection(reminders) {
  const place = make('div');
  const message = make('p', { role: 'status' });
  const about = make('p', {}, 'Get a notification when a task is due. If you don’t tick it off, it comes again the next day at the same time.');

  async function showOff() {
    const turnOn = make('button', { type: 'button', class: 'button', disabled: true }, 'Getting ready…');
    place.replaceChildren(about, turnOn,
      make('p', { class: 'muted hint' }, 'The names, days and times of your tasks are then sent to your own Cloudflare helper, which sends the notifications.'));
    let ready;
    try {
      ready = await reminders.prepare();
    } catch (error) {
      console.warn(error);
      turnOn.replaceWith(button('Try again', () => { message.textContent = ''; showOff(); }, 'button secondary'));
      message.textContent = "The reminder service can't be reached. Check your connection.";
      return;
    }
    turnOn.disabled = false;
    turnOn.textContent = 'Turn on reminders';
    turnOn.addEventListener('click', once(async () => {
      message.textContent = '';
      const result = await reminders.turnOn(ready).catch((error) => {
        console.warn(error);
        return 'failed';
      });
      if (result === 'on') await show();
      else message.textContent = result === 'refused' ? REFUSED : "Reminders couldn't be turned on. Try again in a minute.";
    }));
  }

  function showOn({ problem }) {
    place.replaceChildren(
      make('p', {}, 'Reminders are on. If you don’t tick a task off, it comes again the next day at the same time.'),
      problem ? make('p', { class: 'error' }, PROBLEMS[problem]) : '',
      button('Send a test notification', once(async () => {
        message.textContent = 'Sending…';
        const isSent = await reminders.test().catch(() => false);
        message.textContent = isSent ? 'Sent. It should arrive within a few seconds.' : "It couldn't be sent. Try again in a minute.";
      }), 'button secondary'),
      button('Turn off reminders', once(async () => {
        await reminders.turnOff().catch((error) => console.warn(error));
        message.textContent = 'Reminders are off.';
        await show();
      }), 'button secondary'));
  }

  async function show() {
    const record = await reminders.read();
    if (!canRemind()) {
      place.replaceChildren(about, make('p', { class: 'muted' }, 'Notifications work only in the app on your Home Screen. Open Ferments from its icon there.'));
    } else if (record.on) showOn(record);
    else showOff();
  }
  show().catch((error) => console.error(error));
  return make('section', {}, make('h2', {}, 'Reminders'), place, message);
}
