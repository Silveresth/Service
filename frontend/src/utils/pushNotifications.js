import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import api from '../api/axios';

/**
 * Initializes Native Push Notifications using Capacitor for Android/iOS
 */
export async function initPushNotifications(userId) {
  if (!Capacitor.isNativePlatform()) {
    console.log('[Push] Running on web, native push notifications bypassed.');
    return;
  }

  console.log('[Push] Initializing native push notifications...');

  // 1. Request permission and register
  let permStatus = await PushNotifications.checkPermissions();
  
  if (permStatus.receive === 'prompt') {
    permStatus = await PushNotifications.requestPermissions();
  }

  if (permStatus.receive !== 'granted') {
    console.warn('[Push] Permission not granted for push notifications.');
    return;
  }

  // 2. Add event listeners before registering
  await PushNotifications.removeAllListeners();

  // Registration success (returns the token)
  await PushNotifications.addListener('registration', async (token) => {
    const fcmToken = token.value;
    console.log('[Push] Native registration success. Device Token:', fcmToken);
    
    // Save the FCM device token in the backend database
    try {
      await api.post('/fcm/register/', {
        token: fcmToken,
        device_type: Capacitor.getPlatform()
      });
      console.log('[Push] Token successfully saved on backend.');
    } catch (err) {
      console.error('[Push] Failed to register token on backend:', err);
    }
  });

  // Registration error
  await PushNotifications.addListener('registrationError', (error) => {
    console.error('[Push] Registration error:', error);
  });

  // Received in foreground
  await PushNotifications.addListener('pushNotificationReceived', (notification) => {
    console.log('[Push] Notification received in foreground:', notification);
    // Dispatch local app event to update UI badges/counters reactively
    window.dispatchEvent(new CustomEvent('app_notification', {
      detail: {
        notif_type: notification.data?.type || 'systeme',
        message: notification.body
      }
    }));
  });

  // Action performed (clicked by user)
  await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
    console.log('[Push] Notification action performed:', action);
    const data = action.notification.data;
    if (data?.url) {
      // Redirect using hash router scheme (e.g. /#/chat/12)
      window.location.href = `/#${data.url}`;
    }
  });

  // 3. Register device with APNS / FCM
  await PushNotifications.register();
}
