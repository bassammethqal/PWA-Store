import { apiClient } from './api';

export function isFcmConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID &&
      import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID &&
      import.meta.env.VITE_FIREBASE_APP_ID &&
      import.meta.env.VITE_FIREBASE_VAPID_KEY,
  );
}

const TOKEN_STORAGE_KEY = 'pwa_store_fcm_token';

export async function registerWebPushDevice(): Promise<{ supported: boolean; registered: boolean; reason?: string }> {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    return { supported: false, registered: false, reason: 'Browser does not support web notifications' };
  }

  if (!isFcmConfigured()) {
    return { supported: true, registered: false, reason: 'Firebase web config not set; using in-app notifications' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { supported: true, registered: false, reason: 'Notification permission denied' };
  }

  // Note: If Firebase client SDK is added later, initializeApp/getMessaging/getToken can populate real FCM token.
  // For now, keep a safe runtime check if a token was injected or stored.
  const existingToken = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (existingToken) {
    await apiClient.post('/notifications/tokens', {
      fcmToken: existingToken,
      platform: 'WEB',
      deviceName: navigator.userAgent.slice(0, 80),
    });
    return { supported: true, registered: true };
  }

  return {
    supported: true,
    registered: false,
    reason: 'Permission granted; ready for FCM VAPID token',
  };
}

export async function unregisterWebPushDevice(): Promise<void> {
  const existingToken = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!existingToken) return;
  await apiClient.delete('/notifications/tokens', { data: { fcmToken: existingToken } }).catch(() => {});
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}
