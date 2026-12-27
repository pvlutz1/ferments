// When a reminder is sent. An item is { id, text, dueOn: 'YYYY-MM-DD',
// time: 'HH:MM' }, in the owner's time zone. From its due day on, it comes
// every day at its time until the site says that it was done.
const DAY_MS = 24 * 60 * 60 * 1000;

function wallClock(instant, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(instant).map(({ type, value }) => [type, value]));
  return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
}

// A second pass settles days on which the clocks change.
export function toInstant(day, time, timeZone) {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let instant = wanted;
  for (let pass = 0; pass < 2; pass += 1) instant += wanted - wallClock(instant, timeZone);
  return instant;
}

const dayAt = (instant, timeZone) => new Date(wallClock(instant, timeZone)).toISOString().slice(0, 10);
const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10);

// The first time after `after`.
export function nextTime({ dueOn, time }, timeZone, after) {
  const today = dayAt(after, timeZone);
  const day = dueOn > today ? dueOn : today;
  const instant = toInstant(day, time, timeZone);
  return instant > after ? instant : toInstant(nextDay(day), time, timeZone);
}

export const messageFor = (texts) => (texts.length === 1
  ? { title: texts[0], body: 'Tap to tick it off.' }
  : { title: `${texts.length} things to do`, body: texts.join('\n') });
