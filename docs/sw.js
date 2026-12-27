// Keeps every file of one version on the phone, so the site opens without a
// connection. A new version waits until the owner taps Update now or closes the
// site, and never mixes with the old one.

// Written by tools/build-offline.mjs. Don't change these by hand.
// <files>
const BUILD = '1.1.0-3d6f98cb';
const FILES = {
  'app.webmanifest': 'sha256-xzo4MXEcQnugbP4xF131uQJfVkiWWO0XExKcU2tjdbw=',
  'css/app.css': 'sha256-hGFo6oonmHE5tp4FYspNsdDc/+pZd0irW6P4OZVLz2I=',
  'icons/icon-180.png': 'sha256-5NgwzMOSdjg6yQTvczseG4R9O9hiFS3sTYuFs/OZIh4=',
  'icons/icon-192.png': 'sha256-KLz9AdMP5zNkOejfd5GUYhMGkb0LL/yPXJ7Pq5UzNrQ=',
  'icons/icon-512.png': 'sha256-70UdKm5VWEqNrvR/zFM6D3PvVK3YrbmzG3jFwudHrfc=',
  'icons/icon.svg': 'sha256-Sb1d3mq0YzFal2CnoLRtXnJ9BvS8WZEV4+ptSIrt/O0=',
  'index.html': 'sha256-DZW/Lb9P7lJCJhyti2QKu9aVn7bFzKHUqtVwlZDqbT0=',
  'js/app.js': 'sha256-2IgYpd1U80Lw2U5XGgg6E7bj6zYtCBJvj+cR6cOIQDE=',
  'js/core/backup.js': 'sha256-u6SxOG/8sNQFR08yZEQADYF9qrf31lmAcYDaZJ8JnQg=',
  'js/core/batches.js': 'sha256-JSclVUokGOJMxJZ98AQwQG5W53ta0rv108BNSY3rl5Q=',
  'js/core/dates.js': 'sha256-vpBH+tzNkT+2CFyKvYWK5iWVESqbk+RaMbjH+mDHyy8=',
  'js/core/import-recipe.js': 'sha256-LC7ERUtW9ZM9PDZ5FImr+scuF2XI4drpupH553LDsc8=',
  'js/core/recipes.js': 'sha256-43SsWE0CFhSt1XZ6pWzkjh5RfWC2lP38kxN30qW4CCY=',
  'js/data/database.js': 'sha256-G8/Dr1pzOp+Cb8KLm3PQkTwX9C9Xkzl3psUarM93JUY=',
  'js/data/drafts.js': 'sha256-kMQyCv16SqtUT1gaU+yDDEf2KixHMw3JHHqDvyAw++4=',
  'js/data/store.js': 'sha256-j9nBOy/9rAGW0SL9krdjAuwfip0PJlbHqb0wom9bBRQ=',
  'js/dom.js': 'sha256-rgrs2dPiHcbGGMhdX+v4tWJPVuoBAnXTKoHuZnMQUu4=',
  'js/helper-address.js': 'sha256-/ntQefBM7AahrRdlg8h+68p0ZO5nnK6v25Mp2F4qA0Y=',
  'js/icons.js': 'sha256-h3N3z1kDEOvRJFhmp89x3KHJ5UVSLVYiHswRphkvPqU=',
  'js/offline.js': 'sha256-Tp2ouSZ0MZ/wNSG9QCEpCdS8vOfeGwunYqIifdKOCds=',
  'js/router.js': 'sha256-mPhe5H8fKftUQBSZbKpGN7S5CVZK+xpe3zKRWUwvB30=',
  'js/screens/active.js': 'sha256-XyPUZt/r0cLxRz8hPywEox3XR7ECSPHL061+hK9PAUs=',
  'js/screens/batch-form.js': 'sha256-lUa0noJTD9BdK3iF9PbkRwrmoX7aTmwYiTJ4+0700II=',
  'js/screens/batch.js': 'sha256-bTVWsyJ3y9fgUwQgqiExI0+QIOi67tpPcj540/yecHY=',
  'js/screens/export-backup.js': 'sha256-BxJ2DX6p7SmsfMf7rBPlTL1g7M/372JOGgHaRr6wK+U=',
  'js/screens/fields.js': 'sha256-FwRhs0xfjfhsKfi75Vwl6cjP/2AsqLFZ6crdw2mvbmM=',
  'js/screens/finish.js': 'sha256-guNEg+a+yBhS9X9L08NFiSCpX9f9xLAk2OIfZpQ/sqE=',
  'js/screens/link.js': 'sha256-YYc0M66mGbm7oyakwKDKa2Ru6PIH5L8e1Lpj+xhgc9s=',
  'js/screens/parts.js': 'sha256-gKq4+8Al/Jz+aGFkv/ghwmo/nhW2e8PtI/ZMvepJ0/Q=',
  'js/screens/past.js': 'sha256-3tqmA4j204UYlsUcHWc/DeoBAMVTH8bqOkWjk5OedZI=',
  'js/screens/recipe-form.js': 'sha256-R2gsDI1ln3KiElFanPW8Wh/bAMIesnvv27U49rqE9QE=',
  'js/screens/recipe.js': 'sha256-eoexyAWmMjllFD/8CbMP1GvC9eqM3HT+3JENvNRquWw=',
  'js/screens/recipes.js': 'sha256-6wct1KF4xO4rCoBF8Jxnp5dq3p2NH7mUBWoNfb7VMZ8=',
  'js/screens/settings.js': 'sha256-1gsvQdyLspghZkdBKo5saE6deWSU9/azih4p7oPFO7U=',
  'js/version.js': 'sha256-UoI/9jNb2GV5o+BCt1OqwjxTCAeZyIKh7U9Mf+iQvxs=',
};
// </files>

const PREFIX = 'ferments-site-files-';
const CACHE = PREFIX + BUILD;

// The checksum makes sure that every file belongs to this version. Just after a
// release the server can still send an old copy of some of them. Then nothing
// is installed, and the browser tries again later.
const ask = (path) => new Request(path, { cache: 'reload', integrity: FILES[path] });

async function store() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(Object.keys(FILES).map(async (path) => {
      const response = await fetch(ask(path));
      if (!response.ok) throw new Error(`${path}: ${response.status}`);
      await cache.put(path, response);
    }));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

async function dropOldVersions() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
}

self.addEventListener('install', (event) => event.waitUntil(store()));
self.addEventListener('activate', (event) => event.waitUntil(dropOldVersions()));
self.addEventListener('message', ({ data }) => {
  if (data === 'use-this-version') self.skipWaiting();
});

// The phone may clear stored files when it runs out of space. They are then
// taken from the network and stored again.
async function answer(event, path) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(path);
  if (stored) return stored;
  event.waitUntil(fetch(ask(path)).then((response) => (response.ok ? cache.put(path, response) : null)).catch(() => {}));
  return fetch(event.request);
}

self.addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  const root = new URL('./', self.location).href;
  if (method !== 'GET' || !url.startsWith(root)) return;
  const path = url.slice(root.length).replace(/[?#].*$/, '') || 'index.html';
  if (Object.hasOwn(FILES, path)) event.respondWith(answer(event, path));
});
