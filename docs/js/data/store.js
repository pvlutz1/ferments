// Reading and saving recipes and batches. Screens use only this.
import { makeBackup } from '../core/backup.js';

const STATUS_ID = 'status';
const REMINDERS_ID = 'reminders';
// What this phone knows about its reminders. `on` is null until the owner has
// chosen. It is not part of a backup, because another phone needs its own.
const START_REMINDERS = { id: REMINDERS_ID, device: null, on: null, sent: null, sentAt: 0, problem: null };
const START_STATUS = { id: STATUS_ID, firstChangeAt: null, changedAt: null, backedUpAt: null };

export function createStore(run, { now = () => new Date().toISOString(), onChange = () => {} } = {}) {
  const list = (name) => run('readonly', (store) => {
    const request = store(name).getAll();
    return () => request.result;
  });
  const one = (name, id) => run('readonly', (store) => {
    const request = store(name).get(id);
    return () => request.result ?? null;
  });

  function changeStatus(store, change) {
    const request = store('settings').get(STATUS_ID);
    request.onsuccess = () => {
      const status = { ...START_STATUS, ...request.result };
      store('settings').put({ ...status, ...change(status) });
    };
  }

  // Notes the time of every change, for the backup reminder.
  const change = async (work) => {
    await run('readwrite', (store) => {
      work(store);
      const time = now();
      changeStatus(store, ({ firstChangeAt }) => ({ firstChangeAt: firstChangeAt ?? time, changedAt: time }));
    });
    onChange();
  };

  return {
    recipes: () => list('recipes'),
    recipe: (id) => one('recipes', id),
    saveRecipe: (recipe) => change((store) => store('recipes').put(recipe)),
    deleteRecipe: (id) => change((store) => store('recipes').delete(id)),

    batches: () => list('batches'),
    batch: (id) => one('batches', id),
    saveBatch: (batch) => change((store) => store('batches').put(batch)),
    deleteBatch: (id) => change((store) => store('batches').delete(id)),

    reminders: async () => ({ ...START_REMINDERS, ...await one('settings', REMINDERS_ID) }),
    saveReminders: (record) => run('readwrite', (store) => { store('settings').put(record); }),

    status: async () => ({ ...START_STATUS, ...await one('settings', STATUS_ID) }),

    backup: () => run('readonly', (store) => {
      const requests = { recipes: store('recipes').getAll(), batches: store('batches').getAll() };
      return () => makeBackup({ recipes: requests.recipes.result, batches: requests.batches.result }, now());
    }),
    noteBackup: (time) => run('readwrite', (store) => {
      changeStatus(store, () => ({ backedUpAt: time }));
    }),
    // Puts the data of a checked backup in place of what is saved, in one step.
    async restore({ recipes, batches, exportedAt }) {
      await run('readwrite', (store) => {
        store('recipes').clear();
        store('batches').clear();
        recipes.forEach((recipe) => store('recipes').put(recipe));
        batches.forEach((batch) => store('batches').put(batch));
        store('settings').put({ id: STATUS_ID, firstChangeAt: exportedAt, changedAt: exportedAt, backedUpAt: exportedAt });
      });
      onChange();
    },
  };
}
