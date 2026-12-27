// Pieces that several screens use.
import { KINDS } from '../core/recipes.js';
import { button, make } from '../dom.js';
import { icon } from '../icons.js';
import { go } from '../router.js';
import { exportBackup } from './export-backup.js';

// The router moves the focus here, so a screen reader starts at the title.
export const title = (text) => make('h1', { tabindex: '-1' }, text);

// Goes to the screen it names, which isn't always the one shown before.
export const backButton = (text, route) =>
  button([icon('back'), text], () => go(route), 'back');

export const kindTag = (kind) => make('span', { class: `tag ${kind}` }, KINDS[kind]);

// A heading with text under it that keeps its line breaks, or nothing when empty.
export const textSection = (heading, text) => (text.trim() === '' ? null
  : make('section', {}, make('h2', {}, heading), make('p', { class: 'typed' }, text)));

export const missingScreen = (what, tab) => ({
  tab,
  content: make('div', {}, backButton('Back', tab), title(`This ${what} is gone`),
    make('p', {}, 'It may have been deleted.')),
});

// Tries to save. If that fails, says so in `place` and offers to try again.
// Returns true when it was saved.
export async function trySave(store, place, save) {
  place.replaceChildren();
  try {
    await save();
    return true;
  } catch (error) {
    console.error(error);
    const message = make('p', { role: 'status' });
    place.replaceChildren(make('div', { class: 'problem', role: 'alert' },
      make('p', {}, "This wasn't saved. Try again. If it keeps happening, export a backup and restart the phone."),
      button('Export backup', async () => { message.textContent = await exportBackup(store); }, 'button secondary'),
      message));
    place.scrollIntoView({ block: 'center' });
    return false;
  }
}

// Runs one tap at a time, so a double tap can't save twice.
export function once(work) {
  let busy = false;
  return async (...args) => {
    if (busy) return;
    busy = true;
    try {
      await work(...args);
    } finally {
      busy = false;
    }
  };
}

// A delete button that asks first. `question` says what is lost.
export function deletePart(store, { noun, question, remove, after }) {
  const problem = make('div');
  const area = make('div');
  const removeOnce = once(async () => {
    if (await trySave(store, problem, remove)) after();
  });
  function offer() {
    area.replaceChildren(button(`Delete ${noun}`, () => {
      area.replaceChildren(make('div', { class: 'problem', role: 'group', 'aria-label': `Delete ${noun}` },
        make('p', {}, `${question} You can't undo this.`),
        button('Yes, delete it', removeOnce, 'button danger'),
        button('No, keep it', offer, 'button secondary')));
    }, 'button danger'));
  }
  offer();
  return make('div', {}, area, problem);
}
