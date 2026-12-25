// Takes the place of the game's old service worker, so that browsers which kept
// an offline copy see the new address. Saved games are not touched.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    (async () => {
      const mine = self.registration.scope;
      for (const name of await caches.keys()) if (name.endsWith(mine)) await caches.delete(name);
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await self.registration.unregister();
      for (const page of pages) if (page.url.startsWith(mine)) page.navigate(page.url).catch(() => {});
    })(),
  );
});
