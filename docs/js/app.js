import { dayOf } from './core/dates.js';
import { createDatabase } from './data/database.js';
import { createDrafts } from './data/drafts.js';
import { createStore } from './data/store.js';
import { make } from './dom.js';
import { createReminders } from './reminders.js';
import { startRouter } from './router.js';
import { activeScreen } from './screens/active.js';
import { batchEditScreen, startScreen } from './screens/batch-form.js';
import { batchScreen } from './screens/batch.js';
import { finishScreen } from './screens/finish.js';
import { title } from './screens/parts.js';
import { linkScreen } from './screens/link.js';
import { pastScreen } from './screens/past.js';
import { recipeFormScreen } from './screens/recipe-form.js';
import { recipeScreen } from './screens/recipe.js';
import { recipesScreen } from './screens/recipes.js';
import { settingsScreen } from './screens/settings.js';

const store = createStore(createDatabase(), { onChange: () => reminders.sync() });
const reminders = createReminders(store);
// Reading localStorage itself can fail, so it is only touched when used.
const drafts = createDrafts(() => localStorage);
const today = () => dayOf(new Date());

function problemScreen(error) {
  console.error(error);
  return {
    content: make('div', {}, title("Your saved data couldn't be opened"),
      make('p', {}, 'Nothing was deleted. Close the site completely, then open it again. If it keeps happening, restart the phone.')),
  };
}

let shownOn = today();
const show = startRouter({
  page: document.getElementById('page'),
  tabBar: document.getElementById('tabs'),
  onError: problemScreen,
  // An update is never installed by itself while a form is open.
  onShow: ({ tabs }) => {
    shownOn = today();
    document.body.classList.toggle('busy', !tabs);
  },
  routes: [
    [/^active$/, activeScreen(store, today)],
    [/^active\/([^/]+)\/edit$/, batchEditScreen(store, drafts, today)],
    [/^active\/([^/]+)\/finish$/, finishScreen(store, drafts, today)],
    [/^active\/([^/]+)$/, batchScreen(store, drafts, today)],
    [/^start$/, startScreen(store, drafts, today)],
    [/^recipes$/, recipesScreen(store)],
    [/^recipes\/new$/, recipeFormScreen(store, drafts)],
    [/^recipes\/link$/, linkScreen(drafts)],
    [/^recipes\/([^/]+)\/edit$/, recipeFormScreen(store, drafts)],
    [/^recipes\/([^/]+)$/, recipeScreen(store)],
    [/^past$/, pastScreen(store)],
    [/^settings$/, settingsScreen(store, reminders)],
  ],
});

// Makes good what couldn't be sent before, and passes on a new time zone.
reminders.sync();
window.addEventListener('online', () => reminders.sync());

// The day counts are of the day the screen was drawn, so a new day redraws it.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  reminders.sync();
  if (shownOn !== today() && !document.body.classList.contains('busy')) show();
});

// iPhones show the pressed look of a button only when the page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });

// Asks the browser not to clear the data by itself.
navigator.storage?.persist?.().catch(() => {});
