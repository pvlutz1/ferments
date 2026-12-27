// Batches: the day count, when each one is ready, and their order.
import { countDays, daysBetween } from './dates.js';

export const OUTCOMES = { kept: 'Kept', discarded: 'Thrown out' };

// The start day is day 0, so a 7-day ferment is ready on day 7.
export const dayNumber = (batch, today) => daysBetween(batch.startedOn, batch.finishedOn ?? today);

export const dayText = (batch, today) => {
  const day = dayNumber(batch, today);
  return day === 0 ? 'Started today' : `Day ${day}`;
};

// { text, state }, where state is 'waiting', 'ready', 'late' or 'open'.
export function readiness(batch, today) {
  const { ongoing, minDays, maxDays } = batch.recipe;
  if (ongoing) return { state: 'open', text: 'Ongoing' };
  if (minDays === null) return { state: 'open', text: 'No set time' };
  const day = dayNumber(batch, today);
  if (day > maxDays) return { state: 'late', text: `${countDays(day - maxDays)} past its time` };
  if (day >= minDays) {
    return { state: 'ready', text: day === maxDays ? 'Ready, last day of its time' : `Ready, up to ${countDays(maxDays - day)} left` };
  }
  return {
    state: 'waiting',
    text: minDays === maxDays
      ? `Ready in ${countDays(minDays - day)}`
      : `Ready in ${minDays - day} to ${maxDays - day} days`,
  };
}

// How far along it is, from 0 to 1, or null when there is no set time.
export function progress(batch, today) {
  const { minDays } = batch.recipe;
  return minDays === null ? null : Math.min(1, dayNumber(batch, today) / minDays);
}

const daysToReady = (batch, today) =>
  (batch.recipe.minDays === null ? Infinity : batch.recipe.minDays - dayNumber(batch, today));

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// The one due soonest comes first. Those without a set time come last.
export const activeBatches = (batches, today) => batches
  .filter(({ finishedOn }) => finishedOn === null)
  .sort((a, b) => compare(daysToReady(a, today), daysToReady(b, today)) ||
    compare(a.startedOn, b.startedOn) || compare(a.name, b.name));

export const pastBatches = (batches) => batches
  .filter(({ finishedOn }) => finishedOn !== null)
  .sort((a, b) => compare(b.finishedOn, a.finishedOn) || compare(b.startedOn, a.startedOn) || compare(a.name, b.name));

export const notesInOrder = (batch) => batch.log
  .map((note, index) => [note, index])
  .sort(([a, i], [b, j]) => compare(b.on, a.on) || j - i)
  .map(([note]) => note);
