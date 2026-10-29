/* Réveil du serveur : l'hébergeur le met en veille après une période sans requête.
   L'application l'appelle à l'ouverture puis au retour au premier plan (au plus une fois
   toutes les 10 minutes). En dehors de l'utilisation, la tâche planifiée externe
   (cron-job.org) appelle /api/ping/ toutes les 10 minutes. */
import { AppState } from 'react-native';
import api from '../api/axios';

const INTERVALLE = 10 * 60 * 1000;
let dernierPing = 0;

function reveiller() {
  if (Date.now() - dernierPing < INTERVALLE) return;
  dernierPing = Date.now();
  api.get('/ping/').catch(() => {});
}

/** Démarre la surveillance ; retourne la fonction d'arrêt. */
export function surveillerReveil() {
  reveiller();
  const abonnement = AppState.addEventListener('change', (etat) => {
    if (etat === 'active') reveiller();
  });
  return () => abonnement.remove();
}
