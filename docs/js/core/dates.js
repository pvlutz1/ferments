// Dates are calendar days written as YYYY-MM-DD, in the phone's own time zone.
const DAY_MS = 24 * 60 * 60 * 1000;
const two = (number) => String(number).padStart(2, '0');

export const dayOf = (date) =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

// Counted in UTC, so a change to or from summer time never adds or drops a day.
const toUtc = (day) => Date.parse(`${day}T00:00:00Z`);

export function isDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) return false;
  const time = toUtc(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

export const addDays = (day, count) => new Date(toUtc(day) + count * DAY_MS).toISOString().slice(0, 10);

export const showTime = (time, locale) =>
  new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(Date.parse(`2000-01-01T${time}:00Z`));

export const showDay = (day, locale) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(toUtc(day));

export const countDays = (count) => `${count} ${count === 1 ? 'day' : 'days'}`;
