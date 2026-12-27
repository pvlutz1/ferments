// Making and checking backup files. A file is checked in full before anything
// saved is replaced, so a damaged one can never cost data.
import { dayOf, isDay } from './dates.js';
import { OUTCOMES } from './batches.js';
import { fromText, toText } from './photos.js';
import { KINDS, MAX_DAYS } from './recipes.js';
import { isTime } from './tasks.js';
import { upgradeBatch, upgradeRecipe } from './upgrade.js';

export const SCHEMA_VERSION = 3;
const FORMAT = 'ferments-site-backup';
const REMIND_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

export class BackupError extends Error {
  constructor(code) {
    super(code);
    this.code = code; // 'damaged' or 'newer'
  }
}

export const makeBackup = ({ recipes, batches, photos }, now) =>
  ({ format: FORMAT, schemaVersion: SCHEMA_VERSION, exportedAt: now, recipes, batches, photos: photos.map(toText) });

export const backupFileName = (day) => `ferments-backup-${day}.json`;

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value) => typeof value === 'string';
const isText = (value) => isString(value) && value.trim() !== '';
const isListOf = (check) => (value) => Array.isArray(value) && value.every(check);
const isCount = (value, max) => Number.isInteger(value) && value >= 1 && value <= max;
const hasOwnIds = (list) => new Set(list.map(({ id }) => id)).size === list.length;

const isTask = (task) => isObject(task) && isText(task.id) && isText(task.name) && isCount(task.everyDays, 365) &&
  (task.time === null || isTime(task.time));

const isRange = ({ ongoing, minDays, maxDays }) =>
  (minDays === null && maxDays === null) ||
  (!ongoing && isCount(minDays, MAX_DAYS) && isCount(maxDays, MAX_DAYS) && minDays <= maxDays);

const hasRecipeFields = (recipe) => isObject(recipe) && isText(recipe.name) &&
  isString(recipe.kind) && Object.hasOwn(KINDS, recipe.kind) &&
  isString(recipe.ingredients) && isString(recipe.method) && isString(recipe.notes) &&
  typeof recipe.ongoing === 'boolean' && isRange(recipe) &&
  isListOf(isTask)(recipe.tasks);

const isRecipe = (recipe) => hasRecipeFields(recipe) && isText(recipe.id);

const isNote = (note) => isObject(note) && isText(note.id) && isDay(note.on) && isText(note.text);

const isEnd = ({ startedOn, finishedOn, outcome, rating, nextTime }) => isString(nextTime) &&
  (rating === null || isCount(rating, 5)) &&
  (finishedOn === null
    ? outcome === null
    : isDay(finishedOn) && finishedOn >= startedOn && isString(outcome) && Object.hasOwn(OUTCOMES, outcome));

const isBatch = (batch) => isObject(batch) && isText(batch.id) && isText(batch.name) &&
  (batch.recipeId === null || isText(batch.recipeId)) && hasRecipeFields(batch.recipe) &&
  isObject(batch.next) && batch.recipe.tasks.every(({ id }) => isDay(batch.next[id])) &&
  isDay(batch.startedOn) && isListOf(isNote)(batch.log) && isEnd(batch);

// Returns { exportedAt, recipes, batches, photos } or throws a BackupError.
export function readBackup(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new BackupError('damaged');
  }
  if (!isObject(file) || file.format !== FORMAT || !Number.isInteger(file.schemaVersion)) throw new BackupError('damaged');
  if (file.schemaVersion > SCHEMA_VERSION) throw new BackupError('newer');
  const { exportedAt } = file;
  let { recipes, batches } = file;
  if (file.schemaVersion === 1) {
    try {
      recipes = recipes.map(upgradeRecipe);
      batches = batches.map((batch) => upgradeBatch(batch, dayOf(new Date())));
    } catch {
      throw new BackupError('damaged');
    }
  }
  const isGood = isString(exportedAt) && !Number.isNaN(Date.parse(exportedAt)) &&
    isListOf(isRecipe)(recipes) && isListOf(isBatch)(batches) && hasOwnIds(recipes) && hasOwnIds(batches);
  if (!isGood) throw new BackupError('damaged');
  // Photos came with version 3.
  const texts = file.schemaVersion < 3 ? [] : file.photos;
  const batchIds = new Set(batches.map(({ id }) => id));
  const photos = Array.isArray(texts) ? texts.map((photo) => fromText(photo, batchIds)) : [null];
  if (photos.includes(null) || !hasOwnIds(photos)) throw new BackupError('damaged');
  return { exportedAt, recipes, batches, photos };
}

// Reminds when something was changed that no recent backup holds.
export function needsBackup({ changedAt, backedUpAt, firstChangeAt }, now) {
  if (!changedAt || (backedUpAt && backedUpAt >= changedAt)) return false;
  return Date.parse(now) - Date.parse(backedUpAt ?? firstChangeAt) >= REMIND_AFTER_MS;
}
