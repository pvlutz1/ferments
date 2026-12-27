// Keeps every file of one version on the phone, so the site opens without a
// connection. A new version waits until the owner taps Update now or closes the
// site, and never mixes with the old one.

// Written by tools/build-offline.mjs. Don't change these by hand.
// <files>
const BUILD = '1.3.0-d734016e';
const FILES = {
  'app.webmanifest': 'sha256-xzo4MXEcQnugbP4xF131uQJfVkiWWO0XExKcU2tjdbw=',
  'css/app.css': 'sha256-2e08GTI1S3E3r2aR+jG99I1UkJejhjlPNVMJWzRSDUQ=',
  'icons/icon-180.png': 'sha256-5NgwzMOSdjg6yQTvczseG4R9O9hiFS3sTYuFs/OZIh4=',
  'icons/icon-192.png': 'sha256-KLz9AdMP5zNkOejfd5GUYhMGkb0LL/yPXJ7Pq5UzNrQ=',
  'icons/icon-512.png': 'sha256-70UdKm5VWEqNrvR/zFM6D3PvVK3YrbmzG3jFwudHrfc=',
  'icons/icon.svg': 'sha256-Sb1d3mq0YzFal2CnoLRtXnJ9BvS8WZEV4+ptSIrt/O0=',
  'index.html': 'sha256-IYa/mjY+xETHVqR1C7HKOdUtzUxAw0sQNAgrpQ8PQLE=',
  'js/app.js': 'sha256-eyt2IObGBSTDRsJR19BGI9V7pm4t/l6LiPIJQAdeLkc=',
  'js/core/backup.js': 'sha256-HpbYhPukpGLZ97vlsgGF7QSUFIuQyK2z0mkDZBzf2Xo=',
  'js/core/batches.js': 'sha256-JSclVUokGOJMxJZ98AQwQG5W53ta0rv108BNSY3rl5Q=',
  'js/core/dates.js': 'sha256-FQibLPYLPmXxycmN96hMbH+ZMhHdc4bn+cKM8kxL+h8=',
  'js/core/import-recipe.js': 'sha256-LC7ERUtW9ZM9PDZ5FImr+scuF2XI4drpupH553LDsc8=',
  'js/core/photos.js': 'sha256-Le2ixiBj/M19800wYEB9wV7AI9dfkNHR168vip/mnAc=',
  'js/core/recipes.js': 'sha256-TCQmN+CN5uFMbP4KFqIRNUy8OC+Dxtn65C4QmKC8vhg=',
  'js/core/tasks.js': 'sha256-0arA0iWsKu116EIYEvA/BmHGsDByxSq2XebzD/sJPO0=',
  'js/core/upgrade.js': 'sha256-t5SD2z0VG1cuQRf6rzPufQowgblSLcWUDE3v3uGSN/0=',
  'js/data/database.js': 'sha256-rrl7WReRc3OZwqBV5S3WBvtPS9QqGUoHXoltYio5cPA=',
  'js/data/drafts.js': 'sha256-kMQyCv16SqtUT1gaU+yDDEf2KixHMw3JHHqDvyAw++4=',
  'js/data/store.js': 'sha256-5zdwm4KGlIfOmM0eObYV+sbDWl8MuBgjC/7ysSTCinc=',
  'js/dom.js': 'sha256-rgrs2dPiHcbGGMhdX+v4tWJPVuoBAnXTKoHuZnMQUu4=',
  'js/helper-address.js': 'sha256-oG6X1jeVr/MjY2usZJNMEsyLQAmhnspTXeVmvfwNWwE=',
  'js/icons.js': 'sha256-h3N3z1kDEOvRJFhmp89x3KHJ5UVSLVYiHswRphkvPqU=',
  'js/offline.js': 'sha256-Tp2ouSZ0MZ/wNSG9QCEpCdS8vOfeGwunYqIifdKOCds=',
  'js/reminders.js': 'sha256-EW3vul3Uq2iJETjnpi/ONZfsfZfmulCH9iO3PUmY4w8=',
  'js/router.js': 'sha256-mPhe5H8fKftUQBSZbKpGN7S5CVZK+xpe3zKRWUwvB30=',
  'js/screens/active.js': 'sha256-IyaWVbppUdXWRQGQEUjdTvpLuQJAt1QHYFRe34XwM74=',
  'js/screens/batch-form.js': 'sha256-85SMtXMa/4aJA6Gqp2bjPe0j4qIU0GPeJH7C3rEF8V8=',
  'js/screens/batch.js': 'sha256-g0o8d8lU8L3Rb2rIL6kWiLKbO2Bm39b+Ie4cjDTYSHQ=',
  'js/screens/due.js': 'sha256-w+svhii9BtZ7zxPs2+OaRYUVUit3vNnk+t2gHbs0KGY=',
  'js/screens/export-backup.js': 'sha256-iQtUYSGMhjm51LVgfAu1KUlbc3bbKaiocUr3o0gzybM=',
  'js/screens/fields.js': 'sha256-FwRhs0xfjfhsKfi75Vwl6cjP/2AsqLFZ6crdw2mvbmM=',
  'js/screens/finish.js': 'sha256-vThATtnknUeiJmRuRo9blU56PrVj3hcb2bPLJ3/ctr8=',
  'js/screens/link.js': 'sha256-u7gn11wJQbsfP6jIH35GiyuASprHU0yAem+hcDU2boA=',
  'js/screens/parts.js': 'sha256-gKq4+8Al/Jz+aGFkv/ghwmo/nhW2e8PtI/ZMvepJ0/Q=',
  'js/screens/past.js': 'sha256-3tqmA4j204UYlsUcHWc/DeoBAMVTH8bqOkWjk5OedZI=',
  'js/screens/photos.js': 'sha256-4Kfy7Ft0i8xjsj0lmh4jY1cDWftiQv6i5I4VlkN4Ye0=',
  'js/screens/recipe-form.js': 'sha256-p62tH8yrhznR3ib0KYEBRyIqrIUul6nI8JePjQtrjdw=',
  'js/screens/recipe.js': 'sha256-eoexyAWmMjllFD/8CbMP1GvC9eqM3HT+3JENvNRquWw=',
  'js/screens/recipes.js': 'sha256-6wct1KF4xO4rCoBF8Jxnp5dq3p2NH7mUBWoNfb7VMZ8=',
  'js/screens/reminders.js': 'sha256-tMJEYNfUSdBnSJBfA4UOAUlsjxXr185POoZw5eZMw20=',
  'js/screens/settings.js': 'sha256-5NiUoH+PsgH8WCmuJFbPz4gfrYQcbs23CX/Sw5/vD2Q=',
  'js/screens/task-fields.js': 'sha256-BWeFaBRRNZTZsBwPEcewfnVzCtJv1IGLSQpK0LwojbM=',
  'js/version.js': 'sha256-YC0k3OEbzl1wO3NpfMQ/sJNanxQnoniyI21az72PdP8=',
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

// A reminder from the online helper. iPhones show it by themselves, and then
// say so with `notification`. Other browsers leave it to this page.
self.addEventListener('push', (event) => {
  if (event.notification) return;
  const { title, body, navigate } = event.data.json().notification;
  event.waitUntil(self.registration.showNotification(title, { body, icon: 'icons/icon-192.png', data: { navigate } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { navigate } = event.notification.data ?? {};
  if (navigate) event.waitUntil(self.clients.openWindow(navigate));
});
