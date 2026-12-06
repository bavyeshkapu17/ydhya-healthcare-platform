
import { initializeApp } from 'firebase/app';
import { getMessaging, isSupported } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const requiredConfig = [
  'apiKey',
  'authDomain',
  'projectId',
  'messagingSenderId',
  'appId',
] as const;

const missingConfig = requiredConfig.filter(
  (key) => !firebaseConfig[key]
);

if (missingConfig.length > 0) {
  console.error(
    'Missing Firebase configuration fields:',
    missingConfig
  );
}

const app = initializeApp(firebaseConfig);

export const getFirebaseMessaging = async () => {
  try {
    if (missingConfig.length > 0) {
      throw new Error(
        `Missing Firebase configuration: ${missingConfig.join(', ')}`
      );
    }

    const supported = await isSupported();

    if (!supported) {
      throw new Error(
        'This browser environment does not support Firebase Messaging.'
      );
    }

    return getMessaging(app);
  } catch (error) {
    console.error(
      'Firebase Messaging initialization error:',
      error
    );

    throw error;
  }
};
