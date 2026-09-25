import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/axios';
import { navigate } from '../navigation/navigationRef';

const TOKEN_KEY = 'sm_fcm_token';

// Affichage des notifications reçues pendant que l'app est ouverte.
// Les appels entrants y arrivent déjà par WebSocket (écran d'appel) : pas de doublon.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const isCall = notification?.request?.content?.data?.type === 'call';
    return {
      shouldShowBanner: !isCall,
      shouldShowList: !isCall,
      shouldPlaySound: !isCall,
      shouldSetBadge: false,
    };
  },
});

const CALL_CATEGORY = 'incoming_call';

// Canal « Appels » (importance max, visible sur l'écran verrouillé) + actions Répondre / Refuser
async function setupCallNotifications() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('calls', {
      name: 'Appels',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 800, 600, 800, 600, 800],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: false,
      sound: 'default',
      lightColor: '#10b981',
    });
  }
  await Notifications.setNotificationCategoryAsync(CALL_CATEGORY, [
    { identifier: 'answer', buttonTitle: 'Répondre', options: { opensAppToForeground: true } },
    { identifier: 'decline', buttonTitle: 'Refuser', options: { opensAppToForeground: false, isDestructive: true } },
  ]);
}

/**
 * Demande l'autorisation, récupère le jeton FCM natif (Firebase) et
 * l'enregistre côté backend (/fcm/register/), qui envoie les push via firebase-admin.
 */
/**
 * Retourne { token } si l'appareil est enregistré, sinon { error } avec la cause exacte
 * (utilisé par le diagnostic « Tester les notifications » du profil).
 */
export async function registerForPushNotifications() {
  try {
    if (!Device.isDevice) return { error: 'Les notifications push ne fonctionnent pas sur un émulateur.' };

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Service Market',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#10b981',
      });
    }
    await setupCallNotifications().catch(() => {});

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') {
      return { error: 'Autorisation refusée : activez les notifications de Service Market dans les réglages du téléphone.' };
    }

    let token;
    try {
      ({ data: token } = await Notifications.getDevicePushTokenAsync());
    } catch (e) {
      return { error: `Jeton Firebase indisponible (Google Play Services / google-services.json) : ${e?.message || e}` };
    }
    if (!token) return { error: 'Jeton Firebase vide.' };

    await api.post('/fcm/register/', { token, device_type: Platform.OS });
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return { token };
  } catch (e) {
    return { error: e?.response?.data?.error || e?.message || 'Enregistrement impossible.' };
  }
}

/** Diagnostic complet : enregistrement de l'appareil puis envoi réel d'une notification de test. */
export async function testPushNotifications() {
  const reg = await registerForPushNotifications();
  if (reg.error) return { ok: false, message: reg.error };
  try {
    const res = await api.post('/fcm/test/');
    const b = res.data || {};
    if (b.envoyes > 0) return { ok: true, message: 'Notification envoyée : elle doit apparaître dans quelques secondes.' };
    return { ok: false, message: b.raison || (b.erreurs || []).join('\n') || "Le serveur n'a pas pu envoyer la notification." };
  } catch (e) {
    return {
      ok: false,
      message: e?.response?.status === 404
        ? "Le serveur n'est pas à jour : déployez la dernière version du backend."
        : e?.message || 'Serveur injoignable.',
    };
  }
}

/** À la déconnexion : l'appareil ne reçoit plus les notifications du compte. */
export async function unregisterPushNotifications() {
  try {
    const token = await AsyncStorage.getItem(TOKEN_KEY);
    if (token) await api.post('/fcm/unregister/', { token });
  } catch (e) {
  } finally {
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  }
}

/** Ouvre l'écran correspondant au contenu de la notification. */
export function handleNotificationNavigation(data = {}, action) {
  const reservationId = data.reservation_id ? Number(data.reservation_id) : null;
  if (data.type === 'call' && reservationId) {
    if (action === 'decline') {
      // Refus sans ouvrir l'app : l'appelant est prévenu par le serveur
      api.post(`/reservations/${reservationId}/appel/refuser/`).catch(() => {});
      return;
    }
    navigate('Call', {
      reservationId,
      correspondant: data.caller_name,
      incoming: true,
      autoAnswer: action === 'answer',
    });
  } else if ((data.type === 'message' || data.type === 'chat') && reservationId) {
    navigate('Chat', { reservationId });
  } else if (data.type === 'reservation' || data.type === 'paiement') {
    navigate('Reservations');
  } else {
    navigate('Notifications');
  }
}

/** Écoute les clics sur les notifications (app ouverte, en arrière-plan ou fermée). */
const APPEL_VALIDITE_MS = 45000;

function onResponse(response, coldStart) {
  const { notification, actionIdentifier } = response;
  const data = notification.request.content.data || {};
  // Un appel ne se rejoint plus au-delà de sa durée de sonnerie
  if (coldStart && data.type === 'call' && Date.now() - (notification.date || 0) > APPEL_VALIDITE_MS) return;
  const action = actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? undefined : actionIdentifier;
  handleNotificationNavigation(data, action);
  Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {});
}

export function listenNotificationTaps() {
  setupCallNotifications().catch(() => {});
  Notifications.getLastNotificationResponseAsync().then((response) => {
    if (response) onResponse(response, true);
  });
  const sub = Notifications.addNotificationResponseReceivedListener((response) => onResponse(response, false));
  return () => sub.remove();
}
