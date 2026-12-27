// Keeps the reminders of one phone and sends them on time. Cloudflare wakes it
// at the time set with setAlarm, so nothing runs in between.
import { makeKeys, makeToken, send } from './push.js';
import { messageFor, nextTime } from './schedule.js';

const HOME = 'https://pvlutz1.github.io/ferments/';
const RETRY_MS = 5 * 60 * 1000;
const MAX_TRIES = 12;
const MAX_ITEMS = 300;
// The push services of Apple, Google and Mozilla. Nothing is sent elsewhere.
const PUSH_HOSTS = /^(?:[a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com)$/;

const isText = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max;
const isBase64 = (value, length) => typeof value === 'string' && value.length === length && /^[\w-]+$/.test(value);

function isTimeZone(value) {
  try {
    return isText(value, 60) && Boolean(new Intl.DateTimeFormat('en-US', { timeZone: value }));
  } catch {
    return false;
  }
}

function isSubscription(value) {
  try {
    const { protocol, hostname } = new URL(value.endpoint);
    return protocol === 'https:' && PUSH_HOSTS.test(hostname) && isText(value.endpoint, 1000) &&
      isBase64(value.keys.p256dh, 87) && isBase64(value.keys.auth, 22);
  } catch {
    return false;
  }
}

const isItem = (item) => isText(item?.id, 100) && isText(item.text, 200) &&
  /^\d{4}-\d\d-\d\d$/.test(item.dueOn) && !Number.isNaN(Date.parse(item.dueOn)) && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time);

export const isPlan = (plan) => isTimeZone(plan?.timeZone) && isSubscription(plan.subscription) &&
  Array.isArray(plan.items) && plan.items.length <= MAX_ITEMS && plan.items.every(isItem);

export class Reminders {
  constructor(state, env, now = () => Date.now()) {
    this.storage = state.storage;
    this.now = now;
  }

  async fetch(request) {
    const { action, ...body } = await request.json();
    return Response.json(await this[action](body));
  }

  // Each phone gets keys of its own, made here. The private one never leaves.
  async key() {
    let keys = await this.storage.get('keys');
    if (!keys) {
      keys = await makeKeys();
      await this.storage.put('keys', keys);
    }
    return { publicKey: keys.publicKey };
  }

  // Takes the place of everything sent before.
  async save({ subscription, timeZone, items }) {
    const old = await this.storage.get('plan');
    if (old?.gone === subscription.endpoint) return { gone: true };
    const now = this.now();
    // A reminder that is just now being sent must not be skipped.
    const after = new Map(old?.items.map((item) => [`${item.id} ${item.dueOn} ${item.time}`, item.after]));
    const plan = {
      subscription: { endpoint: subscription.endpoint, keys: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth } },
      timeZone,
      items: items.map(({ id, text, dueOn, time }) =>
        ({ id, text, dueOn, time, after: after.get(`${id} ${dueOn} ${time}`) ?? now })),
      tries: 0,
      gone: null,
    };
    return { gone: false, next: await this.keep(plan) };
  }

  async remove() {
    await this.storage.deleteAlarm();
    await this.storage.delete('plan');
    return {};
  }

  async test() {
    const plan = await this.storage.get('plan');
    if (!plan || plan.gone) return { sent: false };
    const result = await this.notify(plan, { title: 'Reminders work', body: 'This is how a reminder looks.' });
    return { sent: result === 'sent' };
  }

  async keep(plan, retryAt = null) {
    await this.storage.put('plan', plan);
    const times = plan.items.map((item) => nextTime(item, plan.timeZone, item.after));
    const next = retryAt ?? (times.length > 0 ? Math.min(...times) : null);
    if (next === null) await this.storage.deleteAlarm();
    else await this.storage.setAlarm(next);
    return next;
  }

  async notify({ subscription }, { title, body }) {
    try {
      const { origin } = new URL(subscription.endpoint);
      await this.key();
      const keys = await this.storage.get('keys');
      let pass = await this.storage.get('pass');
      if (pass?.audience !== origin || pass.renewAt <= this.now()) {
        pass = await makeToken(keys, origin, HOME, this.now());
        await this.storage.put('pass', pass);
      }
      // The form that iPhones can show without help from the site.
      const message = { web_push: 8030, notification: { title, body, navigate: `${HOME}#active` } };
      return await send(message, subscription, { publicKey: keys.publicKey, token: pass.token });
    } catch (error) {
      console.warn(error);
      return 'failed';
    }
  }

  async alarm() {
    const plan = await this.storage.get('plan');
    if (!plan || plan.gone) return;
    const now = this.now();
    const due = plan.items.filter((item) => nextTime(item, plan.timeZone, item.after) <= now);
    if (due.length === 0) {
      await this.keep(plan);
      return;
    }
    const result = await this.notify(plan, messageFor(due.map(({ text }) => text)));
    // The site may have sent a new plan in the meantime. That one counts.
    const latest = await this.storage.get('plan');
    if (!latest) return;
    if (result === 'gone' && latest.subscription.endpoint === plan.subscription.endpoint) {
      await this.storage.put('plan', { ...latest, items: [], gone: latest.subscription.endpoint });
      return;
    }
    if (result !== 'sent' && plan.tries + 1 < MAX_TRIES) {
      await this.keep({ ...latest, tries: plan.tries + 1 }, now + RETRY_MS);
      return;
    }
    const isDone = new Set(due.map(({ id, dueOn, time }) => `${id} ${dueOn} ${time}`));
    const items = latest.items.map((item) => (isDone.has(`${item.id} ${item.dueOn} ${item.time}`) ? { ...item, after: now } : item));
    await this.keep({ ...latest, items, tries: 0 });
  }
}
