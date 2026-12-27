// Saved data in the browser's IndexedDB. Sites under the same github.io
// address share storage, so the name starts with ferments-site-.
import { dayOf } from '../core/dates.js';
import { upgradeBatch, upgradeRecipe } from '../core/upgrade.js';

const DATABASE_NAME = 'ferments-site-data';
const STORES = ['recipes', 'batches', 'settings', 'photos'];

// One step per version: UPGRADES[0] makes version 1, and so on. Never change a
// step that has been published. Add a new one.
const UPGRADES = [
  (database) => ['recipes', 'batches', 'settings'].forEach((store) => database.createObjectStore(store, { keyPath: 'id' })),
  (database, transaction) => {
    const change = (name, upgrade) => {
      const store = transaction.objectStore(name);
      const reading = store.getAll();
      reading.onsuccess = () => reading.result.forEach((record) => store.put(upgrade(record)));
    };
    change('recipes', upgradeRecipe);
    change('batches', (batch) => upgradeBatch(batch, dayOf(new Date())));
  },
  (database) => database.createObjectStore('photos', { keyPath: 'id' }),
];

export function createDatabase(indexedDB = globalThis.indexedDB) {
  let opening = null;

  function open() {
    opening ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, UPGRADES.length);
      request.onupgradeneeded = ({ oldVersion }) => {
        UPGRADES.slice(oldVersion).forEach((upgrade) => upgrade(request.result, request.transaction));
      };
      request.onsuccess = () => {
        const database = request.result;
        // iOS can drop the connection while the site is in the background, and
        // a newer version of the site in another tab needs it closed.
        database.onclose = () => { opening = null; };
        database.onversionchange = () => {
          database.close();
          opening = null;
        };
        resolve(database);
      };
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      opening = null;
      throw error;
    });
    return opening;
  }

  async function begin(mode) {
    const options = { durability: 'strict' };
    try {
      return (await open()).transaction(STORES, mode, options);
    } catch (error) {
      if (error.name !== 'InvalidStateError') throw error;
      opening = null; // the connection was lost, so open a new one
      return (await open()).transaction(STORES, mode, options);
    }
  }

  // Either everything in the transaction happens or nothing does. work gets a
  // function that returns a store, and may return a function for the result.
  return async function run(mode, work) {
    const transaction = await begin(mode);
    return new Promise((resolve, reject) => {
      let result;
      transaction.onabort = () => reject(transaction.error ?? new Error('Not saved'));
      transaction.oncomplete = () => resolve(result?.());
      try {
        result = work((name) => transaction.objectStore(name));
      } catch (error) {
        reject(error);
        transaction.abort();
      }
    });
  };
}
