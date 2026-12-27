# Ferments & Cures: specification

A hobby site for one person, used mainly from an iPhone Home Screen. It succeeds if the owner sees at a glance what is going and what day it is on, and can repeat a good batch a year later. It fails if it loses records.

**Status:** step 1 (Recipes, Active and Past) is built and waits for its iPhone check. Step 2 is reminders as real iPhone notifications, which the owner chose over calendar alerts. Step 3 is adjusting after real use.

## Screens

- **Active** opens first. One card per batch: name, kind, day, progress and when it is ready. The one due soonest is first. Batches without a set time are last.
- **Recipes** can be searched by name and ingredient, and filtered by kind.
- **Past** lists finished batches, newest first. **Make again** starts a batch from the past batch's own recipe and shows what the owner wrote for next time.
- **Batch** shows the dates, dated notes and the recipe as used. It can be finished, changed, moved back to Active or deleted.
- **Settings** (the gear on Active) has backup, restore, version and update.

- **Add from a link** (from New recipe) fills in the recipe form from a web page. The owner checks and changes it before saving. It is hidden while `HELPER_ADDRESS` is empty.

## Online helper

`worker/` is a small Cloudflare Worker on the free plan, set up by `wrangler.jsonc`. Cloudflare publishes it from `main`. It fetches the page behind a link and returns only its schema.org recipe data, or without that, what stands under its Ingredients and Instructions headings (`worker/headings.js`). It answers only this site and stores nothing. The site turns the data into form fields (`docs/js/core/import-recipe.js`). Pages with neither, and websites that refuse the helper, can't be read. Firebase was ruled out because its functions need a billing account. Step 2 can use the same helper to send notifications, because the free plan includes scheduled runs.

## Rules

- **Days:** the start day is day 0. "Day 4" is four days later, so a 7-day ferment is ready on day 7. Dates are calendar days in the phone's time zone (`YYYY-MM-DD`).
- **Usual time** is a range in days, "ongoing", or empty. One number alone counts for both ends.
- **A batch holds its own copy of the recipe.** Nothing on a batch reads the live recipe. `recipeId` only records where it came from.
- **Regular tasks** are a name and a number of days. Step 2 adds times and notifications.
- **Safety:** the site records what the owner enters. It never says that a cure or ferment is safe.
- **It starts empty.** Don't add recipes unless the owner asks.

## Data

IndexedDB `ferments-site-data`, version 1, with the stores `recipes`, `batches` and `settings`. `settings` holds one record, `status`, with the times of the first change, the last change and the last backup.

- Recipe: `id, name, kind ('ferment' | 'cure'), ingredients, method, ongoing, minDays, maxDays, tasks [{ id, name, everyDays }], notes, createdAt, updatedAt`
- Batch: `id, recipeId, name, recipe (the copy), startedOn, log [{ id, on, text }], finishedOn, outcome ('kept' | 'discarded'), rating (1-5), nextTime`. `finishedOn` and `outcome` are `null` while active. `rating` may be `null`.

A backup is one JSON file with all recipes and batches. Restoring checks the whole file first, asks, then replaces everything in one step. Active shows a reminder when changes have gone without a backup for 14 days.

What is typed in a form is kept in `localStorage` (`ferments-site-draft-…`) until it is saved or canceled, because iPhones may close the site in the background.

## Built the same way as the owner's Workout site

Plain HTML, CSS and JavaScript modules, published from `docs/` by GitHub Pages. The considered alternatives were an online database (needs a sign-in and puts records with an outside service) and an App Store app (needs a Mac and a paid developer program).

## Not included yet

Notifications, photos, weight tracking for cured meats, sync between devices.
