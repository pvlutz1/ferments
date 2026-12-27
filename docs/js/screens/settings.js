import { BackupError, readBackup } from '../core/backup.js';
import { dayOf, showDay } from '../core/dates.js';
import { button, make } from '../dom.js';
import { checkForUpdate, isReadyOffline } from '../offline.js';
import { VERSION } from '../version.js';
import { exportBackup } from './export-backup.js';
import { backButton, once, title, trySave } from './parts.js';
import { remindersSection } from './reminders.js';

const UPDATE_TEXTS = {
  current: 'You have the newest version.',
  ready: 'Update ready. Tap Update now at the top.',
  failed: "Couldn't check. Try again when you're online.",
  unavailable: "This browser can't store the site.",
};
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const summary = (recipes, batches, photos) =>
  `${plural(recipes, 'recipe', 'recipes')}, ${plural(batches, 'batch', 'batches')} and ${plural(photos, 'photo', 'photos')}`;
const summaryOf = ({ recipes, batches, photos }) => summary(recipes.length, batches.length, photos.length);
const savedSummary = async (store) => {
  const [recipes, batches, photos] = await Promise.all([store.recipes(), store.batches(), store.countPhotos()]);
  return summary(recipes.length, batches.length, photos);
};

export const settingsScreen = (store, reminders) => async () => {
  const [status, saved, offline] = await Promise.all([store.status(), savedSummary(store), isReadyOffline()]);
  const last = make('p', { class: 'muted' });
  const showLast = (time) => {
    last.textContent = time ? `Last backup: ${showDay(dayOf(new Date(time)))}.` : 'No backup made yet.';
  };
  showLast(status.backedUpAt);
  const exported = make('p', { role: 'status' });
  const restoring = make('div', { 'aria-live': 'polite' });
  const problem = make('div');

  async function choose(input) {
    const [file] = input.files;
    if (!file) return;
    problem.replaceChildren();
    let backup;
    try {
      backup = readBackup(await file.text());
    } catch (error) {
      const isNewer = error instanceof BackupError && error.code === 'newer';
      restoring.replaceChildren(make('p', { class: 'error' }, isNewer
        ? 'This backup comes from a newer version of the site. Update the site first. Nothing was changed.'
        : "This file isn't a complete backup from this site. Nothing was changed."));
      return;
    } finally {
      input.value = '';
    }
    restoring.replaceChildren(make('div', { class: 'problem', role: 'group', 'aria-label': 'Restore backup' },
      make('p', {}, `This backup from ${showDay(dayOf(new Date(backup.exportedAt)))} holds ${summaryOf(backup)}.`),
      make('p', {}, `It replaces everything saved here now: ${await savedSummary(store)}. You can't undo this.`),
      button('Yes, replace everything', once(async () => {
        if (!(await trySave(store, problem, () => store.restore(backup)))) return;
        restoring.replaceChildren(make('p', {}, `Restored ${summaryOf(backup)}.`));
        showLast(backup.exportedAt);
      }), 'button danger'),
      button('No, keep what I have', () => restoring.replaceChildren(), 'button secondary')));
  }

  const file = make('input', { id: 'restore-file', class: 'visually-hidden', type: 'file', onchange: () => choose(file) });
  const updateMessage = make('p', { role: 'status' });
  return {
    tab: 'active',
    content: make('div', {},
      backButton('Active', 'active'), title('Settings'),
      remindersSection(reminders),
      make('section', {}, make('h2', {}, 'Backup'),
        make('p', {}, `Your ${saved} are saved on this device. A backup file keeps them safe if the phone is lost or the site's data is cleared.`),
        last,
        button('Export backup', once(async () => {
          exported.textContent = await exportBackup(store);
          showLast((await store.status()).backedUpAt);
        })),
        exported,
        make('label', { class: 'button secondary', for: 'restore-file' }, 'Restore a backup'), file,
        restoring, problem),
      make('section', {}, make('h2', {}, 'About'),
        make('p', {}, `Version ${VERSION}. ${offline ? 'Ready to use offline.' : 'Not stored for offline use yet.'}`),
        button('Check for update', once(async () => {
          updateMessage.textContent = 'Checking…';
          updateMessage.textContent = UPDATE_TEXTS[await checkForUpdate()];
        }), 'button secondary'),
        updateMessage)),
  };
};
