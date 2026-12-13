// Firebase Cloud Messaging background service worker placeholder.
// Activated automatically when Firebase Web SDK is configured with VITE_FIREBASE_* keys.
self.addEventListener('push', (event) => {
  if (!event.data) return;
  try {
    const payload = event.data.json();
    const title = payload.notification?.title || 'PWA Store';
    const body = payload.notification?.body || '';
    const actionUrl = payload.data?.actionUrl || '/';
    event.waitUntil(
      self.registration.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/logo-icon.png',
        data: { actionUrl },
      }),
    );
  } catch {
    // ignore malformed push payload
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.actionUrl || '/';
  event.waitUntil(clients.openWindow(target));
});
