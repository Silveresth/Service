/* Rafraîchissement en temps réel d'un écran à partir des événements du serveur (WebSocket).
   Plusieurs événements rapprochés (ex. « statut changé » + « notification » pour la même
   action) ne déclenchent qu'UN rechargement : moins de requêtes, écran plus fluide. */
import { useEffect, useRef } from 'react';
import { on } from '../utils/events';

/**
 * rafraichir(data) : appelé avec le dernier événement retenu.
 * filtre(data) : true si l'événement concerne cet écran (par défaut : toute notification,
 * tout changement de statut de réservation et la reconnexion après une coupure).
 * actif : false pour ignorer les événements (écran en arrière-plan dans la pile : il se
 * recharge déjà en revenant au premier plan).
 */
export default function useTempsReel(rafraichir, { filtre, delai = 600, actif = true } = {}) {
  const rafraichirRef = useRef(rafraichir);
  const filtreRef = useRef(filtre);
  const actifRef = useRef(actif);
  useEffect(() => {
    rafraichirRef.current = rafraichir;
    filtreRef.current = filtre;
    actifRef.current = actif;
  });

  useEffect(() => {
    let minuteur = null;
    const arreter = on('ws_message', (data) => {
      const accepte = filtreRef.current
        ? filtreRef.current(data)
        : ['notification', 'reservation_status_update', 'ws_reconnecte'].includes(data?.type);
      if (!accepte || !actifRef.current) return;
      clearTimeout(minuteur);
      minuteur = setTimeout(() => rafraichirRef.current(data), delai);
    });
    return () => {
      arreter();
      clearTimeout(minuteur);
    };
  }, [delai]);
}

/** Notifications qui concernent un type donné (« reservation », « paiement », « chat »…). */
export const notificationDe = (...types) => (data) =>
  data?.type === 'ws_reconnecte' || (data?.type === 'notification' && types.includes(String(data.notif_type || '')));

/** Toute notification sauf les messages de discussion (+ reconnexion). */
export const horsChat = (data) =>
  data?.type === 'ws_reconnecte' || (data?.type === 'notification' && data.notif_type !== 'chat');
