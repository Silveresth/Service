import { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axios';
import { getCurrentPosition } from '../utils/geo';
import { tr } from '../i18n';

const DELAI_CONFIRMATION_S = 30;

/**
 * Radar Express réel (même logique que la version Capacitor) :
 *   1. position GPS du client
 *   2. /smart-match/match/ → prestataires classés (distance réelle calculée par le backend)
 *   3. réservation urgente envoyée au premier
 *   4. 30 s pour confirmer (vérification toutes les 3 s), sinon annulation
 *      automatique et proposition au prestataire suivant.
 *
 * step : 'select' | 'radar' | 'waiting' | 'success' | 'failure'
 */
export default function useExpressMatch() {
  const [step, setStep] = useState('select');
  const [category, setCategory] = useState(null);
  const [matches, setMatches] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [bookingId, setBookingId] = useState(null);
  const [countdown, setCountdown] = useState(DELAI_CONFIRMATION_S);
  const [error, setError] = useState('');
  const [loadingText, setLoadingText] = useState('');
  const posRef = useRef(null);
  const bookingRef = useRef(null);

  const cancelPending = useCallback(() => {
    if (bookingRef.current) {
      api.patch(`/reservations/${bookingRef.current}/`, { statut: 'annulee' }).catch(() => {});
    }
    bookingRef.current = null;
  }, []);

  const proposeTo = useCallback(async (list, idx) => {
    setCurrentIdx(idx);
    setStep('waiting');
    setCountdown(DELAI_CONFIRMATION_S);
    try {
      const formData = new FormData();
      formData.append('service_id', String(list[idx].service_id));
      formData.append('type_demande', 'urgente');
      formData.append('date_debut', new Date().toISOString());
      formData.append('lieu', posRef.current.adresse || 'Demande Express (position du client)');
      formData.append('client_se_deplace', 'false');
      formData.append('moyen_paiement', 'Cash');
      formData.append('latitude', posRef.current.lat.toFixed(6));
      formData.append('longitude', posRef.current.lng.toFixed(6));
      const res = await api.post('/reservations/reserver/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      bookingRef.current = res.data?.id || null;
      setBookingId(res.data?.id || null);
    } catch (err) {
      setError(err.response?.data?.error || tr('Impossible de créer la demande express.'));
      setStep('failure');
    }
  }, []);

  const launch = useCallback(async (cat) => {
    setCategory(cat);
    setStep('radar');
    setError('');
    setBookingId(null);
    bookingRef.current = null;
    setLoadingText('Localisation GPS…');

    const pos = await getCurrentPosition({ withAddress: true });
    if (!pos) {
      setError(tr('Activez la localisation : le radar express a besoin de votre position réelle.'));
      setStep('failure');
      return;
    }
    posRef.current = pos;

    setLoadingText('Recherche du prestataire le plus proche…');
    try {
      const res = await api.post('/smart-match/match/', {
        lat: pos.lat,
        lon: pos.lng,
        categories: [String(cat.id)],
        distance_max: 50.0,
      });
      const list = res.data?.top_matches || [];
      if (!list.length) {
        setError(res.data?.message || tr('Aucun prestataire actif trouvé dans cette catégorie.'));
        setStep('failure');
        return;
      }
      setMatches(list);
      proposeTo(list, 0);
    } catch (err) {
      setError(tr('Une erreur est survenue lors de la recherche.'));
      setStep('failure');
    }
  }, [proposeTo]);

  // Compte à rebours + vérification de la confirmation du prestataire
  useEffect(() => {
    if (step !== 'waiting') return undefined;

    const cascade = () => {
      cancelPending();
      const nextIdx = currentIdx + 1;
      if (nextIdx < matches.length) {
        proposeTo(matches, nextIdx);
      } else {
        setError(tr('Aucun prestataire n\'est disponible actuellement.'));
        setStep('failure');
      }
    };

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          cascade();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    const poll = setInterval(async () => {
      if (!bookingRef.current) return;
      try {
        const res = await api.get(`/reservations/${bookingRef.current}/`);
        if (res.data?.statut === 'confirmee') {
          clearInterval(timer);
          clearInterval(poll);
          bookingRef.current = null; // réservation acquise : ne plus jamais l'annuler automatiquement
          setStep('success');
        } else if (['refusee', 'annulee'].includes(res.data?.statut)) {
          // Refus explicite : on passe directement au suivant
          clearInterval(timer);
          clearInterval(poll);
          bookingRef.current = null;
          cascade();
        }
      } catch (e) {}
    }, 3000);

    return () => {
      clearInterval(timer);
      clearInterval(poll);
    };
  }, [step, currentIdx, matches, proposeTo, cancelPending]);

  /** Remet le radar à zéro ; annule la demande si elle attendait encore une réponse. */
  const reset = useCallback(() => {
    if (step === 'waiting') cancelPending();
    bookingRef.current = null;
    setStep('select');
  }, [step, cancelPending]);

  // Quitter l'écran pendant l'attente annule la demande
  useEffect(() => () => {
    if (bookingRef.current) cancelPending();
  }, [cancelPending]);

  return {
    step,
    category,
    matches,
    currentMatch: matches[currentIdx] || null,
    currentIdx,
    bookingId,
    countdown,
    error,
    loadingText,
    launch,
    reset,
  };
}
