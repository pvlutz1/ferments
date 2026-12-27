import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import worker from '../worker/index.js';
import { isPlan, Reminders } from '../worker/reminders.js';
import { messageFor, nextTime, toInstant } from '../worker/schedule.js';

const ZONE = 'America/New_York';
const at = (text) => Date.parse(text);
const iso = (instant) => new Date(instant).toISOString();

test('knows the time zone, also when the clocks change', () => {
  assert.equal(iso(toInstant('2026-01-10', '18:00', ZONE)), '2026-01-10T23:00:00.000Z');
  assert.equal(iso(toInstant('2026-07-10', '18:00', ZONE)), '2026-07-10T22:00:00.000Z');
  assert.equal(iso(toInstant('2026-03-08', '18:00', ZONE)), '2026-03-08T22:00:00.000Z');
  assert.equal(iso(toInstant('2026-03-08', '00:30', ZONE)), '2026-03-08T05:30:00.000Z');
  assert.equal(iso(toInstant('2026-07-10', '08:00', 'Asia/Kolkata')), '2026-07-10T02:30:00.000Z');
});

test('comes on its day, then daily', () => {
  const item = { dueOn: '2026-01-10', time: '18:00' };
  const next = (after) => iso(nextTime(item, ZONE, at(after)));
  assert.equal(next('2026-01-08T12:00:00Z'), '2026-01-10T23:00:00.000Z');
  assert.equal(next('2026-01-10T23:00:00Z'), '2026-01-11T23:00:00.000Z');
  assert.equal(next('2026-01-15T03:00:00Z'), '2026-01-15T23:00:00.000Z'); // still the 14th in New York
});

test('puts several reminders of one time together', () => {
  assert.equal(messageFor(['Stir: Pickles']).title, 'Stir: Pickles');
  assert.deepEqual(messageFor(['Stir: Pickles', 'Turn: Salami']), { title: '2 things to do', body: 'Stir: Pickles\nTurn: Salami' });
});

const subscription = {
  endpoint: 'https://web.push.apple.com/abc',
  keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
};
const stir = { id: 'b1/t1', text: 'Stir: Pickles', dueOn: '2026-01-10', time: '18:00' };
const turn = { id: 'b2/t1', text: 'Turn: Salami', dueOn: '2026-01-10', time: '20:00' };
const plan = (items = [stir, turn]) => ({ subscription, timeZone: ZONE, items });

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

function setUp(statuses = []) {
  const clock = { now: at('2026-01-09T12:00:00Z'), alarm: null };
  const saved = new Map();
  const storage = {
    get: async (name) => structuredClone(saved.get(name)),
    put: async (name, value) => { saved.set(name, structuredClone(value)); },
    delete: async (name) => saved.delete(name),
    setAlarm: async (time) => { clock.alarm = time; },
    deleteAlarm: async () => { clock.alarm = null; },
  };
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push({ at: iso(clock.now), url, headers: options.headers });
    return new Response(null, { status: statuses.shift() ?? 201 });
  };
  const reminders = new Reminders({ storage }, {}, () => clock.now);
  const ring = async () => {
    clock.now = clock.alarm;
    clock.alarm = null;
    await reminders.alarm();
  };
  return { clock, reminders, sent, ring };
}

test('sends on time, again the next day, and stops when it is done', async () => {
  const { clock, reminders, sent, ring } = setUp();
  assert.deepEqual(await reminders.save(plan()), { gone: false, next: at('2026-01-10T23:00:00Z') });
  await ring();
  await ring();
  await ring();
  assert.deepEqual(sent.map((one) => one.at), ['2026-01-10T23:00:00.000Z', '2026-01-11T01:00:00.000Z', '2026-01-11T23:00:00.000Z']);
  assert.equal(sent[0].url, subscription.endpoint);
  assert.equal(sent[0].headers.Authorization, sent[1].headers.Authorization); // Apple wants tokens to be reused
  await reminders.save(plan([{ ...stir, dueOn: '2026-01-12' }]));
  assert.equal(iso(clock.alarm), '2026-01-12T23:00:00.000Z');
  await reminders.save(plan([]));
  assert.equal(clock.alarm, null);
});

test('a change just when it is due does not lose the reminder', async () => {
  const { clock, reminders, sent } = setUp();
  await reminders.save(plan());
  clock.now = at('2026-01-10T23:00:02Z');
  await reminders.save(plan([stir]));
  assert.ok(clock.alarm <= clock.now);
  await reminders.alarm();
  assert.equal(sent.length, 1);
});

test('tries again after a failure, and stops when the phone is gone', async () => {
  const { clock, reminders, sent, ring } = setUp([500, 201, 410]);
  await reminders.save(plan([stir]));
  await ring();
  assert.equal(iso(clock.alarm), '2026-01-10T23:05:00.000Z');
  await ring();
  assert.equal(iso(clock.alarm), '2026-01-11T23:00:00.000Z');
  await ring();
  assert.equal(sent.length, 3);
  assert.equal(clock.alarm, null);
  assert.deepEqual(await reminders.save(plan()), { gone: true });
  assert.deepEqual(await reminders.test(), { sent: false });
  const renewed = { ...plan(), subscription: { ...subscription, endpoint: 'https://web.push.apple.com/new' } };
  assert.equal((await reminders.save(renewed)).gone, false);
  assert.deepEqual(await reminders.test(), { sent: true });
});

test('does not try forever', async () => {
  const { clock, reminders, sent, ring } = setUp(Array(12).fill(500));
  await reminders.save(plan([stir]));
  for (let time = 0; time < 12; time += 1) await ring();
  assert.equal(sent.length, 12);
  assert.equal(iso(clock.alarm), '2026-01-11T23:00:00.000Z');
});

test('checks what the site sends', () => {
  assert.ok(isPlan(plan()));
  assert.equal(isPlan(null), false);
  assert.equal(isPlan({ ...plan(), timeZone: 'Mars/Base' }), false);
  for (const endpoint of ['https://evil.example/', 'http://web.push.apple.com/a', 'https://push.apple.com.evil.example/a']) {
    assert.equal(isPlan({ ...plan(), subscription: { ...subscription, endpoint } }), false, endpoint);
  }
  for (const change of [{ time: '24:00' }, { dueOn: 'soon' }, { text: '' }, { text: 'a'.repeat(201) }]) {
    assert.equal(isPlan(plan([{ ...stir, ...change }])), false);
  }
});

test('each phone reaches only its own reminders', async () => {
  const device = '11111111-2222-4333-8444-555555555555';
  const asked = [];
  const env = { REMINDERS: {
    idFromName: (name) => name,
    get: (id) => ({ fetch: async (url, { body }) => { asked.push([id, JSON.parse(body).action]); return Response.json({ ok: 1 }); } }),
  } };
  const call = (method, path, body, Origin = 'https://pvlutz1.github.io') =>
    worker.fetch(new Request(`https://helper.example${path}`, { method, body, headers: { Origin } }), env);
  assert.equal((await call('POST', '/key', JSON.stringify({ device }))).status, 200);
  assert.equal((await call('PUT', '/reminders', JSON.stringify({ device, ...plan() }))).status, 200);
  assert.deepEqual(asked, [[device, 'key'], [device, 'save']]);
  assert.equal((await call('PUT', '/reminders', JSON.stringify({ device }))).status, 400);
  assert.equal((await call('POST', '/key', '{"device":"x"}')).status, 400);
  assert.equal((await call('POST', '/key', 'x')).status, 400);
  assert.equal((await call('POST', '/key', JSON.stringify({ device }), 'https://evil.example')).status, 403);
  assert.equal((await call('OPTIONS', '/key')).headers.get('Access-Control-Allow-Methods'), 'GET, POST, PUT, DELETE');
  assert.equal(asked.length, 2);
});
