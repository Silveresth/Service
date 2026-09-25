import { createNavigationContainerRef } from '@react-navigation/native';

// Référence globale : permet de naviguer hors d'un écran (clic sur une notification push, appel entrant)
export const navigationRef = createNavigationContainerRef();

let enAttente = null;

export function navigate(name, params) {
  if (navigationRef.isReady()) navigationRef.navigate(name, params);
  else enAttente = { name, params }; // app lancée depuis une notification : on navigue dès que prêt
}

/** À appeler dans onReady du NavigationContainer. */
export function flushNavigation() {
  if (enAttente && navigationRef.isReady()) {
    const { name, params } = enAttente;
    enAttente = null;
    navigationRef.navigate(name, params);
  }
}
