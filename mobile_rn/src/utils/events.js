// Mini bus d'événements (équivalent RN de window.dispatchEvent / addEventListener
// utilisé par la version Capacitor : 'ws_message', 'role_switched', ...).
const listeners = {};

export function emit(event, payload) {
  (listeners[event] || []).slice().forEach((fn) => {
    try {
      fn(payload);
    } catch (e) {
      console.warn(`[events] listener error on ${event}:`, e);
    }
  });
}

export function on(event, fn) {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(fn);
  return () => {
    listeners[event] = (listeners[event] || []).filter((l) => l !== fn);
  };
}

/** État de la connexion temps réel (WebSocket), tenu à jour par AuthContext : les écrans
 * espacent leurs rafraîchissements de secours quand elle fonctionne. */
export const etatTempsReel = { connecte: false };
