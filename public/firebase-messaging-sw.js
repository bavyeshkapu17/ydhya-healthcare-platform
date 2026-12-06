
importScripts(
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js'
);

importScripts(
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js'
);

firebase.initializeApp({
  apiKey: 'AIzaSyATJtd6QVZ7QjDnV8c8EV80_8h6Tgv7xVc',
  authDomain: 'ydhya-healthtech.firebaseapp.com',
  projectId: 'ydhya-healthtech',
  storageBucket: 'ydhya-healthtech.firebasestorage.app',
  messagingSenderId: '681314298513',
  appId: '1:681314298513:web:10eec4d3eb9b06a1ed6d30'
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || 'YDHYA Notification';

  const options = {
    body: payload.notification?.body || 'You have a new notification.',
    icon: '/favicon.ico',
    data: payload.data || {}
  };

  self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    clients.openWindow('/')
  );
});
