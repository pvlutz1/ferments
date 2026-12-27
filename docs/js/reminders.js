// Reminders as notifications. The online helper sends them, so it gets what is
// due and when. That happens only after the owner turns reminders on here.
import { remindersFor } from './core/tasks.js';
import { HELPER_ADDRESS } from './helper-address.js';

const TIMEOUT_MS = 20_000;
const REFRESH_MS = 24 * 60 * 60 * 1000;

const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0));

async function ask(method, path, body) {
  const response = await fetch(`${HELPER_ADDRESS}/${path}`, {
    method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS), referrerPolicy: 'no-referrer', credentials: 'omit',
  });
  if (!response.ok) throw new Error(`The helper answered ${response.status}`);
  return response.json();
}

// iPhones offer this only in the site on the Home Screen, not in Safari.
export const canRemind = () => HELPER_ADDRESS !== '' &&
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function createReminders(store) {
  let queue = Promise.resolve();
  const inTurn = (work) => {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  };
  const change = async (fields) => {
    const record = { ...await store.reminders(), ...fields };
    await store.saveReminders(record);
    return record;
  };

  async function send(record, { force = false } = {}) {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return change({ problem: 'lost' });
    const { device } = record;
    const body = {
      device, subscription: subscription.toJSON(), items: remindersFor(await store.batches()),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    const text = JSON.stringify(body);
    const isFresh = record.sent === text && Date.now() - record.sentAt < REFRESH_MS && !record.problem;
    if (isFresh && !force) return record;
    try {
      const { gone } = await ask('PUT', 'reminders', body);
      if (gone) await subscription.unsubscribe();
      return change({ sent: text, sentAt: Date.now(), problem: gone ? 'lost' : null });
    } catch (error) {
      console.warn(error);
      return change({ problem: 'unsent' });
    }
  }

  return {
    read: () => store.reminders(),

    // Tells the helper what changed, if reminders are on. A failure is noted
    // and made good the next time.
    sync: () => inTurn(async () => {
      const record = await store.reminders();
      if (record.on && canRemind()) await send(record);
    }).catch((error) => console.warn(error)),

    // Gets everything that turning on needs, because iPhones allow it only
    // directly after the tap.
    async prepare() {
      const registration = await navigator.serviceWorker.ready;
      const { device } = await inTurn(async () => {
        const record = await store.reminders();
        return record.device ? record : change({ device: crypto.randomUUID() });
      });
      const { publicKey } = await ask('POST', 'key', { device });
      return { registration, key: toBytes(publicKey) };
    },

    // Returns 'on', 'refused' or 'failed'.
    async turnOn({ registration, key }) {
      const options = { userVisibleOnly: true, applicationServerKey: key };
      try {
        await registration.pushManager.subscribe(options);
      } catch (error) {
        console.warn(error);
        if (Notification.permission === 'denied') return 'refused';
        // An older subscription with another key is in the way.
        const old = await registration.pushManager.getSubscription();
        if (!old) return 'failed';
        await old.unsubscribe();
        await registration.pushManager.subscribe(options);
      }
      const record = await inTurn(async () => send(await change({ on: true, problem: null }), { force: true }));
      return record.problem ? 'failed' : 'on';
    },

    turnOff: () => inTurn(async () => {
      const { device } = await change({ on: false, sent: null, problem: null });
      const registration = await navigator.serviceWorker.ready;
      await (await registration.pushManager.getSubscription())?.unsubscribe();
      // Without a connection this fails, but the notifications can't arrive.
      await ask('DELETE', 'reminders', { device }).catch((error) => console.warn(error));
    }),

    test: async () => {
      const { device } = await store.reminders();
      return (await ask('POST', 'test', { device })).sent;
    },
  };
}
