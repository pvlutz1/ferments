// Regular tasks: when each one of a batch is next due, ticking them off, and
// what the online helper needs to know to send reminders.
import { addDays, daysBetween } from './dates.js';

export const START_TIME = '18:00';
export const isTime = (value) => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);

export function readEvery(text) {
  const typed = String(text).trim();
  const days = /^\d{1,3}$/.test(typed) ? Number(typed) : 0;
  return days >= 1 && days <= 365 ? days : null;
}

// Turns the typed rows into { tasks } or { error }. A row without a name is
// dropped. A task without a time is listed, but sends no reminder.
export function readTasks(rows) {
  const tasks = rows.filter(({ name }) => name.trim() !== '').map(({ id, name, everyDays, time }) =>
    ({ id, name: name.trim(), everyDays: readEvery(everyDays), time: isTime(time) ? time : null }));
  return tasks.some(({ everyDays }) => everyDays === null)
    ? { error: 'Each task needs a whole number of days from 1 to 365.' }
    : { tasks };
}

// Counted in steps from the start day, so that a batch from last month doesn't
// begin with a month of missed tasks.
export function firstDue(startedOn, everyDays, today) {
  const steps = Math.max(1, Math.ceil(daysBetween(startedOn, today) / everyDays));
  return addDays(startedOn, steps * everyDays);
}

// The day on which each task is next due, by task id. A task that is the same
// as in `before` keeps its day.
export function nextDays(batch, today, before = null) {
  const old = before?.startedOn === batch.startedOn ? before : null;
  return Object.fromEntries(batch.recipe.tasks.map(({ id, everyDays }) => {
    const isSame = old?.recipe.tasks.some((task) => task.id === id && task.everyDays === everyDays) && old.next[id];
    return [id, isSame ? old.next[id] : firstDue(batch.startedOn, everyDays, today)];
  }));
}

// The next time is counted from the day it was done.
export function tickTask(batch, id, today) {
  const { everyDays } = batch.recipe.tasks.find((task) => task.id === id);
  return { ...batch, next: { ...batch.next, [id]: addDays(today, everyDays) } };
}

const allTasks = (batches) => batches.filter(({ finishedOn }) => finishedOn === null)
  .flatMap((batch) => batch.recipe.tasks.map((task) => ({ batch, task, dueOn: batch.next[task.id] })));

const orderOf = ({ dueOn, task, batch }) => `${dueOn} ${task.time ?? '99'} ${batch.name}`;

// What is to be done today, with what is late first.
export const dueTasks = (batches, today) => allTasks(batches)
  .filter(({ dueOn }) => dueOn <= today)
  .sort((a, b) => (orderOf(a) < orderOf(b) ? -1 : 1));

export const remindersFor = (batches) => allTasks(batches)
  .filter(({ task }) => task.time !== null)
  .map(({ batch, task, dueOn }) => ({
    id: `${batch.id}/${task.id}`, text: `${task.name}: ${batch.name}`.slice(0, 200), dueOn, time: task.time,
  }));
