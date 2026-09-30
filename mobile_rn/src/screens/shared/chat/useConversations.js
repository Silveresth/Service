// Liste des conversations (= réservations actives de l'utilisateur).
import { useCallback, useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { extractList } from '../../../utils/reservation';

export default function useConversations() {
  const { user } = useAuth();
  const [reservations, setReservations] = useState([]);
  const [chargement, setChargement] = useState(true);

  /** actif() : faux si l'écran a été quitté entre-temps. */
  const lire = useCallback(
    (actif = () => true) =>
      api
        .get('/reservations/')
        .then((res) => actif() && setReservations(extractList(res.data).filter((r) => !['refusee', 'annulee'].includes(r.statut))))
        .catch((err) => console.warn('[Chat] Erreur réservations:', err?.message))
        .finally(() => actif() && setChargement(false)),
    []
  );

  useEffect(() => {
    if (!user) return undefined;
    let actif = true;
    lire(() => actif);
    return () => {
      actif = false;
    };
  }, [user, lire]);

  const recharger = useCallback(() => (user ? lire() : Promise.resolve()), [user, lire]);

  return { reservations, chargement, recharger };
}
