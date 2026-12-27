# Ferments & Cures: specification

A hobby site for one person, used mainly from an iPhone Home Screen. It succeeds if the owner sees at a glance what is going and what day it is on, and can repeat a good batch a year later. It fails if it loses records.

**Status:** step 1 (Recipes, Active and Past) and filling in recipes from a link are live, and the owner said they look good. Step 2, reminders as real iPhone notifications, is live, and the owner got a test and a real reminder on the iPhone. Step 3 is adjusting after real use. Its first part, before and after photos, waits for its iPhone check.

## Screens

- **Active** opens first. **Due today** lists the tasks to tick off, with **Undo**. One card per batch: name, kind, day, progress and when it is ready. The one due soonest is first. Batches without a set time are last.
- **Recipes** can be searched by name and ingredient, and filtered by kind.
- **Past** lists finished batches, newest first. **Make again** starts a batch from the past batch's own recipe and shows what the owner wrote for next time.
- **Batch** shows the dates, dated notes and the recipe as used. It can be finished, changed, moved back to Active or deleted.
- **Settings** (the gear on Active) has backup, restore, version and update.

- **Add from a link** (from New recipe) fills in the recipe form from a web page. The owner checks and changes it before saving. It is hidden while `HELPER_ADDRESS` is empty.

## Online helper

`worker/` is a small Cloudflare Worker on the free plan, set up by `wrangler.jsonc`. Cloudflare publishes it from `main`. It fetches the page behind a link and returns only its schema.org recipe data, or without that, what stands under its Ingredients and Instructions headings (`worker/headings.js`). It answers only this site and stores nothing. The site turns the data into form fields (`docs/js/core/import-recipe.js`). Pages with neither, and websites that refuse the helper, can't be read. Firebase was ruled out because its functions need a billing account.

## Photos

- A batch can have one photo from before and one from after. The forms for starting and finishing offer them, and neither is required. On the batch they can be added, changed and removed later, with **Undo**.
- A photo is saved as a JPEG of at most 1400 pixels on its longer side. That keeps the phone and the backup from filling up, and leaves out where it was taken.
- Photos stay on the phone and are part of the backup. A photo picked in a form is kept only once the form is saved.

## Reminders

- A task is next due a number of days after it was last ticked off, or after the start day. A batch entered with an earlier start doesn't begin with missed tasks.
- From its due day on, a task sends a notification every day at its time until it is ticked off. Tasks due at the same minute share one. A task without a time is only listed.
- The owner turns reminders on in Settings. It works only in the site on the Home Screen. Before that, the helper gets no recipe or batch. After that, it gets the names, due days and times of the tasks of active batches, and the time zone, on every change.
- The helper keeps one Durable Object for each phone, found by a random id. It makes its own sender keys, sets an alarm for the next reminder, tries again every 5 minutes for an hour after a failure, and stops when the phone no longer accepts notifications. Turning reminders off deletes the tasks there.
- If a change can't be sent, the site tries again when it is opened or back online.
- Messages use WebKit's declarative form, which iPhones show by themselves. `sw.js` shows them in other browsers.

## Rules

- **Days:** the start day is day 0. "Day 4" is four days later, so a 7-day ferment is ready on day 7. Dates are calendar days in the phone's time zone (`YYYY-MM-DD`).
- **Usual time** is a range in days, "ongoing", or empty. One number alone counts for both ends.
- **A batch holds its own copy of the recipe.** Nothing on a batch reads the live recipe. `recipeId` only records where it came from.
- **Regular tasks** are a name and a number of days. A time is optional. Each batch has its own tasks.
- **Safety:** the site records what the owner enters. It never says that a cure or ferment is safe.
- **It starts empty.** Don't add recipes unless the owner asks.

## Data

IndexedDB `ferments-site-data`, version 3, with the stores `recipes`, `batches`, `photos` and `settings`. `settings` holds `status`, with the times of the first change, the last change and the last backup, and `reminders`, with what this phone knows about its reminders. The second is not in backups. `docs/js/core/upgrade.js` brings version 1 up to date, in the database and in backups.

- Recipe: `id, name, kind ('ferment' | 'cure'), ingredients, method, ongoing, minDays, maxDays, tasks [{ id, name, everyDays, time ('HH:MM' or null) }], notes, createdAt, updatedAt`
- Batch: `id, recipeId, name, recipe (the copy), startedOn, next ({ task id: next due day }), log [{ id, on, text }], finishedOn, outcome ('kept' | 'discarded'), rating (1-5), nextTime`. `finishedOn` and `outcome` are `null` while active. `rating` may be `null`.
- Photo: `id ('BATCH ID/before' or '…/after'), batchId, moment, type, data (ArrayBuffer, Base64 in a backup)`

A backup is one JSON file with all recipes, batches and photos. Restoring checks the whole file first, asks, then replaces everything in one step. Active shows a reminder when changes have gone without a backup for 14 days.

What is typed in a form is kept in `localStorage` (`ferments-site-draft-…`) until it is saved or canceled, because iPhones may close the site in the background.

## Built the same way as the owner's Workout site

Plain HTML, CSS and JavaScript modules, published from `docs/` by GitHub Pages. The considered alternatives were an online database (needs a sign-in and puts records with an outside service) and an App Store app (needs a Mac and a paid developer program).

## Not included yet

Weight tracking for cured meats, sync between devices.
