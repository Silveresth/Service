import { Capacitor } from '@capacitor/core';
import api from '../api/axios';

let pushInitialized = false;

/**
 * Initialize push notifications.
 * - Requests permission
 * - Gets FCM registration token
 * - Sends token to backend
 * - Sets up foreground in-app notification banners
 */
export async function initPushNotifications(navigate) {
  if (!Capacitor.isNativePlatform()) {
    console.log('[Push] Non-native platform – skipping push init');
    return;
  }

  if (pushInitialized) return;
  pushInitialized = true;

  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');

    // Request permission
    const permResult = await PushNotifications.requestPermissions();
    if (permResult.receive !== 'granted') {
      console.warn('[Push] Permission not granted');
      return;
    }

    // Register with FCM
    await PushNotifications.register();

    // Listen for the registration token (first time or refresh)
    PushNotifications.addListener('registration', async (tokenData) => {
      const fcmToken = tokenData.value;
      console.log('[Push] FCM token:', fcmToken);
      try {
        await api.post('/fcm/register/', {
          token: fcmToken,
          device_type: Capacitor.getPlatform() === 'ios' ? 'ios' : 'android',
        });
        console.log('[Push] FCM token registered with backend');
      } catch (err) {
        console.warn('[Push] Failed to send token to backend:', err);
      }
    });

    // Token registration error
    PushNotifications.addListener('registrationError', (err) => {
      console.error('[Push] Registration error:', err);
    });

    // Foreground notification received – show an in-app banner
    PushNotifications.addListener('pushNotificationReceived', (notification) => {
      console.log('[Push] Foreground notification:', notification);
      showInAppBanner({
        title: notification.title || 'Service Market',
        body: notification.body || '',
        data: notification.data || {},
      }, navigate);
    });

    // User tapped a notification (background / killed state)
    PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
      console.log('[Push] Notification tapped:', action);
      const data = action.notification.data || {};
      handleNotificationTap(data, navigate);
    });

    console.log('[Push] Push notifications fully initialized');
  } catch (err) {
    console.error('[Push] Init error:', err);
  }
}

/**
 * Display a beautiful in-app notification banner when the app is open (foreground)
 */
function showInAppBanner({ title, body, data }, navigate) {
  // Remove any existing banner
  const existing = document.getElementById('__push_banner__');
  if (existing) existing.remove();

  const banner = document.createElement('div');
  banner.id = '__push_banner__';
  Object.assign(banner.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    right: '0',
    zIndex: '99999',
    background: 'linear-gradient(135deg, #1e293b, #0f172a)',
    borderBottom: '1px solid rgba(56,189,248,0.2)',
    boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
    padding: '14px 16px 14px 16px',
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    cursor: 'pointer',
    transform: 'translateY(-100%)',
    transition: 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1)',
    paddingTop: 'calc(14px + env(safe-area-inset-top, 0px))',
  });

  // Icon
  const icon = document.createElement('div');
  Object.assign(icon.style, {
    width: '40px', height: '40px', flexShrink: '0',
    borderRadius: '12px',
    background: 'linear-gradient(135deg, #38bdf8, #818cf8)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '1.2rem', color: '#fff',
  });
  icon.innerHTML = '🔔';

  // Text block
  const textBlock = document.createElement('div');
  textBlock.style.flex = '1';
  textBlock.style.overflow = 'hidden';

  const titleEl = document.createElement('p');
  Object.assign(titleEl.style, {
    margin: '0', color: '#f8fafc', fontWeight: '700', fontSize: '0.9rem',
    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
  });
  titleEl.textContent = title;

  const bodyEl = document.createElement('p');
  Object.assign(bodyEl.style, {
    margin: '3px 0 0', color: '#94a3b8', fontSize: '0.8rem', lineHeight: '1.3',
    display: '-webkit-box', WebkitLineClamp: '2', WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  });
  bodyEl.textContent = body;

  textBlock.appendChild(titleEl);
  textBlock.appendChild(bodyEl);

  // Close button
  const closeBtn = document.createElement('button');
  Object.assign(closeBtn.style, {
    background: 'none', border: 'none', color: '#64748b',
    fontSize: '1.1rem', cursor: 'pointer', padding: '0 4px', flexShrink: '0',
  });
  closeBtn.innerHTML = '✕';
  closeBtn.onclick = (e) => { e.stopPropagation(); dismissBanner(banner); };

  banner.appendChild(icon);
  banner.appendChild(textBlock);
  banner.appendChild(closeBtn);

  banner.onclick = () => {
    dismissBanner(banner);
    handleNotificationTap(data, navigate);
  };

  document.body.appendChild(banner);

  // Animate in
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      banner.style.transform = 'translateY(0)';
    });
  });

  // Auto-dismiss after 5s
  setTimeout(() => dismissBanner(banner), 5000);
}

function dismissBanner(banner) {
  if (!banner || !banner.parentNode) return;
  banner.style.transform = 'translateY(-100%)';
  setTimeout(() => { if (banner.parentNode) banner.remove(); }, 350);
}

/**
 * Route the user based on notification data (reservation, chat, etc.)
 */
function handleNotificationTap(data, navigate) {
  if (navigate) {
    try {
      if (data.type === 'message' && data.reservation_id) {
        navigate(`/chat?reservation=${data.reservation_id}`);
        return;
      } else if (data.type === 'reservation' && data.reservation_id) {
        navigate(`/reservations/${data.reservation_id}`);
        return;
      } else if (data.url) {
        navigate(data.url);
        return;
      }
    } catch (err) {
      console.warn('[Push] Navigation hook error, falling back:', err);
    }
  }
  
  // Fallback to direct window location redirection
  try {
    if (data.type === 'message' && data.reservation_id) {
      window.location.href = `/chat?reservation=${data.reservation_id}`;
    } else if (data.type === 'reservation' && data.reservation_id) {
      window.location.href = `/reservations/${data.reservation_id}`;
    } else if (data.url) {
      window.location.href = data.url;
    }
  } catch (err) {
    console.warn('[Push] Fallback navigation error:', err);
  }
}

/**
 * Unregister / cleanup push listeners (call on logout)
 */
export async function cleanupPushNotifications() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await PushNotifications.removeAllListeners();
    pushInitialized = false;
  } catch (err) {
    console.warn('[Push] Cleanup error:', err);
  }
}
