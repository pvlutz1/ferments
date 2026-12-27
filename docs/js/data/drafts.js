// Keeps what is typed in a form until it is saved, because iPhones may close
// the site while the owner looks something up in another app.
const PREFIX = 'ferments-site-draft-';

export function createDrafts(storage) {
  const attempt = (work) => {
    try {
      return work() ?? null;
    } catch {
      return null; // a draft is a convenience, so a failure is not shown
    }
  };
  return {
    read: (name) => attempt(() => JSON.parse(storage().getItem(PREFIX + name))),
    write: (name, value) => attempt(() => storage().setItem(PREFIX + name, JSON.stringify(value))),
    clear: (name) => attempt(() => storage().removeItem(PREFIX + name)),
  };
}
