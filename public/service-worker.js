// Service Worker for PharmaSarr Location & Expiry Push Notifications
self.addEventListener('install', (event) => {
  console.log('PharmaSarr Service Worker installing...');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('PharmaSarr Service Worker active.');
  event.waitUntil(self.clients.claim());
});

// Cache key for keeping track of notified drug expiry dates to avoid duplicate spams
const NOTIFICATION_CACHE_NAME = 'pharmasarr-notified-cache';

async function hasAlreadyNotified(reminderId, expiryDate) {
  try {
    const cache = await caches.open(NOTIFICATION_CACHE_NAME);
    const cachedResponse = await cache.match(`/notified/${reminderId}`);
    if (cachedResponse) {
      const data = await cachedResponse.json();
      // If the expiry date hasn't changed, we already notified
      if (data.expiryDate === expiryDate) {
        return true;
      }
    }
  } catch (err) {
    console.error('Error checking cached notifications:', err);
  }
  return false;
}

async function markAsNotified(reminderId, expiryDate) {
  try {
    const cache = await caches.open(NOTIFICATION_CACHE_NAME);
    await cache.put(
      `/notified/${reminderId}`,
      new Response(JSON.stringify({ reminderId, expiryDate, notifiedAt: Date.now() }), {
        headers: { 'Content-Type': 'application/json' }
      })
    );
  } catch (err) {
    console.error('Error saving cached notifications:', err);
  }
}

self.addEventListener('message', (event) => {
  console.log('Service Worker received message:', event.data);
  
  if (event.data && event.data.type === 'CHECK_EXPIRY_REMINDERS') {
    const { reminders } = event.data;
    if (!reminders || !Array.isArray(reminders)) return;

    event.waitUntil((async () => {
      const today = new Date();
      
      for (const rem of reminders) {
        if (!rem.expiryDate) continue;

        const expiry = new Date(rem.expiryDate);
        const diffTime = expiry.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        // Trigger if medication is expiring in <= 30 days
        if (diffDays <= 30) {
          // Check cache to prevent spamming
          const alreadySent = await hasAlreadyNotified(rem.id, rem.expiryDate);
          if (alreadySent) {
            console.log(`Notification already sent for ${rem.drugName} (expiry: ${rem.expiryDate})`);
            continue;
          }

          // Trigger local notification via SW registration
          const title = `⚠️ Expiry Warning: ${rem.drugName}`;
          const options = {
            body: diffDays <= 0 
              ? `Your scanned medication has EXPIRED on ${rem.expiryDate}! Stop usage immediately and inspect substitute generic options.` 
              : `Expires in ${diffDays} days (${rem.expiryDate}). Tap here for generic substitutes & safety protocols.`,
            icon: 'https://cdn-icons-png.flaticon.com/512/3028/3028560.png', // Fallback high contrast medicine icon
            badge: 'https://cdn-icons-png.flaticon.com/512/3028/3028560.png',
            vibrate: [200, 100, 200],
            tag: `expiry-alert-${rem.id}`,
            data: {
              url: '/safety-engine',
              reminderId: rem.id
            },
            requireInteraction: true // Keeps the banner visible until user acts
          };

          await self.registration.showNotification(title, options);
          await markAsNotified(rem.id, rem.expiryDate);
          console.log(`Triggered native push notification for ${rem.drugName}`);
        }
      }
    })());
  }
});

self.addEventListener('notificationclick', (event) => {
  console.log('Notification click received:', event.notification.tag);
  event.notification.close();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Find matching open tab
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      // If no tab is open, open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow('/safety-engine');
      }
    })
  );
});
