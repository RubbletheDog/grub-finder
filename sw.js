const cache = "grub-001-v2",
  shell = [
    "./",
    "index.html",
    "app.mjs",
    "core.mjs",
    "style.css",
    "manifest.webmanifest",
    "navbar-lockup-transparent.png",
    "colophon-paw-transparent.png",
    "favicons/favicon.ico",
    "favicons/apple-touch-icon.png",
    "pwa/icon-192.png",
    "pwa/icon-512.png",
    "pwa/icon-maskable-512.png",
  ];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) =>
        c
          .addAll(
            shell.map(
              (path) =>
                new Request(new URL(path, self.registration.scope), {
                  cache: "reload",
                }),
            ),
          )
          .then(() => self.skipWaiting()),
      ),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((a) =>
        Promise.all(
          a
            .filter((k) => k.startsWith("grub-001-") && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "GET" &&
    shell.some(
      (s) => new URL(s, self.registration.scope).href === e.request.url,
    )
  )
    e.respondWith(
      caches
        .open(cache)
        .then((c) => c.match(e.request))
        .then((r) => r || fetch(e.request)),
    );
});
