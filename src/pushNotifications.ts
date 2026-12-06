
import {
  getToken,
  onMessage,
  type MessagePayload,
} from 'firebase/messaging';

import { getFirebaseMessaging } from './firebase';
import { supabase } from './lib/supabase';

export async function enablePushNotifications(): Promise<string> {
  // 1. Check browser support.
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser.');
  }

  if (!('Notification' in window)) {
    throw new Error('Notifications are not supported in this browser.');
  }

  if (!('PushManager' in window)) {
    throw new Error('Push notifications are not supported in this browser.');
  }

  // 2. Verify authenticated user.
  const { data: authData, error: authError } =
    await supabase.auth.getUser();

  if (authError || !authData.user) {
    throw new Error('Please log in to YDHYA first.');
  }

  // 3. Request notification permission.
  let permission = Notification.permission;

  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    throw new Error('Notification permission was not granted.');
  }

  // 4. Initialize Firebase Messaging.
  const messaging = await getFirebaseMessaging();

  if (!messaging) {
    throw new Error('Firebase Messaging is unavailable.');
  }

  // 5. Register YDHYA service worker.
  let registration: ServiceWorkerRegistration;

  try {
    registration = await navigator.serviceWorker.register(
      '/firebase-messaging-sw.js',
      { scope: '/' }
    );

    await registration.update();

    const readyRegistration = await navigator.serviceWorker.ready;

    if (readyRegistration.scope !== registration.scope) {
      throw new Error('YDHYA service worker scope mismatch.');
    }

    registration = readyRegistration;

    if (!registration.active) {
      throw new Error(
        'YDHYA service worker is not active. Refresh the page and try again.'
      );
    }
  } catch (error) {
    console.error('YDHYA service worker error:', error);

    throw new Error(
      error instanceof Error
        ? `Service worker registration failed: ${error.message}`
        : 'Could not register the YDHYA service worker.'
    );
  }

  // 6. Read Firebase VAPID public key.
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

  if (!vapidKey) {
    throw new Error('Firebase VAPID public key is missing.');
  }

  // 7. Generate FCM device token.
  let token: string;

  try {
    token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      throw new Error('Firebase returned an empty device token.');
    }
  } catch (error) {
    console.error('FCM token generation error:', error);

    throw new Error(
      error instanceof Error
        ? `Could not generate device token: ${error.message}`
        : 'Could not generate the Firebase device token.'
    );
  }

  // 8. Detect platform.
  // Desktop browsers are registered as web.
  const userAgent = navigator.userAgent.toLowerCase();

  const platform = /iphone|ipad|ipod/.test(userAgent)
    ? 'ios'
    : /android/.test(userAgent)
      ? 'android'
      : 'web';

  // 9. Save device using authenticated Supabase RPC.
  const { error: registerError } = await supabase.rpc(
    'register_push_device',
    {
      p_fcm_token: token,
      p_platform: platform,
    }
  );

  if (registerError) {
    console.error(
      'Supabase device registration error:',
      registerError
    );

    throw new Error(
      `Could not save device in Supabase: ${registerError.message}`
    );
  }

  console.log('YDHYA device registration successful.');

  return token;
}

// Listen for notifications while the YDHYA page is open.
export function listenForForegroundMessages(
  callback: (payload: MessagePayload) => void
): () => void {
  let unsubscribe: (() => void) | undefined;
  let cancelled = false;

  getFirebaseMessaging()
    .then((messaging) => {
      if (!messaging || cancelled) return;

      unsubscribe = onMessage(messaging, callback);
    })
    .catch((error) => {
      console.error('Foreground notification listener error:', error);
    });

  return () => {
    cancelled = true;
    unsubscribe?.();
  };
}
