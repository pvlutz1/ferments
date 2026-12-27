// Shows the screen named in the address, such as #recipes/new. The part after
// a question mark holds options, such as #start?recipe=ID.
const FIRST_SCREEN = 'active';

export const go = (route) => { location.hash = route; };

export function goBack(fallback) {
  if (history.length > 1) history.back();
  else location.replace(`#${fallback}`);
}

// Goes on to a screen so that Back skips the one being left.
export const goInstead = (route) => location.replace(`#${route}`);

// routes is a list of [pattern, screen]. Each screen is a function that gets
// { id, options } and returns { content, tab, tabs, keepScroll }.
export function startRouter({ routes, page, tabBar, onError, onShow = () => {} }) {
  const scrolls = new Map();
  let shownPath = null;
  let latest = 0;

  async function show() {
    const turn = ++latest;
    if (shownPath !== null) scrolls.set(shownPath, window.scrollY);
    const [path, query] = (location.hash.slice(1) || FIRST_SCREEN).split('?');
    const [match, screen] = routes
      .map(([pattern, candidate]) => [pattern.exec(path), candidate])
      .find(([found]) => found) ?? [[FIRST_SCREEN], routes[0][1]];
    let shown;
    try {
      shown = await screen({ id: match[1], options: new URLSearchParams(query) });
    } catch (error) {
      shown = onError(error);
    }
    if (turn !== latest) return;
    const { content, tab = path.split('/')[0], keepScroll = false, tabs = true } = shown;
    page.replaceChildren(content);
    tabBar.hidden = !tabs;
    onShow({ tabs });
    for (const link of tabBar.querySelectorAll('a')) {
      if (tab === link.hash.slice(1)) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    page.querySelector('h1')?.focus({ preventScroll: true });
    window.scrollTo(0, keepScroll ? scrolls.get(path) ?? 0 : 0);
    shownPath = path;
  }

  history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', show);
  show();
  return show;
}
