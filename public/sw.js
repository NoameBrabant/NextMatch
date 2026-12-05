// Service worker minimal : rend l'app installable et permet d'afficher
// des notifications système. Un clic sur une notif ouvre / focus l'app.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((c) => "focus" in c);
      if (existing) return existing.focus();
      return self.clients.openWindow("/");
    }),
  );
});

// Prêt pour la v2 : notifications push envoyées par un serveur
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "Match à venir", {
      body: data.body,
      icon: data.icon || "/icon.svg",
      tag: data.tag,
    }),
  );
});
