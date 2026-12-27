// Recipes: their fields, checks, search and the words for their times.
import { countDays } from './dates.js';

export const KINDS = { ferment: 'Ferment', cure: 'Cure' };
export const MAX_DAYS = 3650;

export const emptyRecipe = () => ({
  name: '', kind: 'ferment', ingredients: '', method: '',
  ongoing: false, minDays: null, maxDays: null, tasks: [], notes: '',
});

const wholeNumber = (text) => (/^\d{1,4}$/.test(String(text).trim()) ? Number(text) : NaN);

// Turns the two typed boxes into a range. One box alone counts for both.
// Returns { minDays, maxDays } or { error }.
export function readRange(ongoing, minText, maxText) {
  if (ongoing) return { minDays: null, maxDays: null };
  const texts = [minText, maxText].map((text) => String(text ?? '').trim());
  if (texts.every((text) => text === '')) return { minDays: null, maxDays: null };
  const [minDays, maxDays] = texts.map((text, index) => wholeNumber(text === '' ? texts[1 - index] : text));
  if (![minDays, maxDays].every((days) => days >= 1 && days <= MAX_DAYS)) {
    return { error: `Use whole days from 1 to ${MAX_DAYS}.` };
  }
  if (minDays > maxDays) return { error: 'The first number of days must not be larger than the second.' };
  return { minDays, maxDays };
}

export const readEvery = (text) => {
  const days = wholeNumber(text);
  return days >= 1 && days <= 365 ? days : null;
};

export function timeText({ ongoing, minDays, maxDays }) {
  if (ongoing) return 'Ongoing';
  if (minDays === null) return 'No set time';
  return minDays === maxDays ? countDays(minDays) : `${minDays} to ${maxDays} days`;
}

export const taskText = ({ name, everyDays }) =>
  `${name}, ${everyDays === 1 ? 'every day' : `every ${everyDays} days`}`;

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

export function findRecipes(recipes, { text = '', kind = '' } = {}) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return recipes
    .filter((recipe) => kind === '' || recipe.kind === kind)
    .filter((recipe) => {
      const all = `${recipe.name}\n${recipe.ingredients}`.toLowerCase();
      return words.every((word) => all.includes(word));
    })
    .sort(byName);
}

// The part of a recipe that a batch copies, so later edits can't reach it.
export function copyOfRecipe({ name, kind, ingredients, method, ongoing, minDays, maxDays, tasks, notes }) {
  return structuredClone({ name, kind, ingredients, method, ongoing, minDays, maxDays, tasks, notes });
}
