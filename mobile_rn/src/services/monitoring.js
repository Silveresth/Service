import * as Sentry from '@sentry/react-native';

/**
 * Suivi des plantages (Sentry). Désactivé tant que EXPO_PUBLIC_SENTRY_DSN n'est
 * pas défini (variable d'environnement EAS) : aucune donnée n'est envoyée.
 * Pas de données personnelles : ni IP, ni en-têtes d'authentification, ni corps de requête.
 */
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const monitoringEnabled = !!DSN;

if (monitoringEnabled) {
  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    environment: __DEV__ ? 'development' : 'production',
    beforeSend(event) {
      if (event.request) {
        delete event.request.headers;
        delete event.request.cookies;
        delete event.request.data;
      }
      if (event.user) event.user = { id: event.user.id };
      return event;
    },
    beforeBreadcrumb(crumb) {
      // Les URL peuvent contenir un jeton (WebSocket ?token=…)
      if (crumb.data?.url) crumb.data.url = String(crumb.data.url).replace(/token=[^&]+/g, 'token=***');
      return crumb;
    },
  });
}

/** Associe les erreurs à l'identifiant (uniquement) de l'utilisateur connecté. */
export function setMonitoringUser(id) {
  if (monitoringEnabled) Sentry.setUser(id ? { id: String(id) } : null);
}

export function wrapApp(App) {
  return monitoringEnabled ? Sentry.wrap(App) : App;
}
