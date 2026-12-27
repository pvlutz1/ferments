// Brings records from version 1 to version 2, in the database and in backups:
// tasks get a time, and batches the day on which each task is next due.
import { nextDays, START_TIME } from './tasks.js';

export const upgradeRecipe = (recipe) =>
  ({ ...recipe, tasks: recipe.tasks.map((task) => ({ time: START_TIME, ...task })) });

export function upgradeBatch(batch, today) {
  const upgraded = { ...batch, recipe: upgradeRecipe(batch.recipe) };
  return { ...upgraded, next: nextDays(upgraded, today) };
}
