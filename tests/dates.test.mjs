import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayOf, daysBetween, isDay, showDay } from '../docs/js/core/dates.js';

test('counts calendar days across months, leap years and clock changes', () => {
  assert.equal(daysBetween('2026-03-01', '2026-03-01'), 0);
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2); // US clocks change on March 8
  assert.equal(daysBetween('2026-10-31', '2026-11-02'), 2); // and on November 1
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.equal(daysBetween('2026-12-31', '2027-01-01'), 1);
});

test('uses the day on the phone, not in UTC', () => {
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(dayOf(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
});

test('refuses days that do not exist', () => {
  assert.ok(isDay('2028-02-29'));
  for (const value of ['2026-02-29', '2026-13-01', '2026-1-1', '', null, 5]) assert.equal(isDay(value), false);
});

test('shows a day', () => assert.equal(showDay('2026-03-01', 'en-US'), 'Mar 1, 2026'));
