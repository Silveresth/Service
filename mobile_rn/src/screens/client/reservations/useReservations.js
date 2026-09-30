/* Données et actions de l'écran Réservations (sans affichage) : cache par compte,
   rafraîchissement temps réel, guide de la page, actions et suivi des paiements. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../../../api/axios';
import { on } from '../../../utils/events';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { useVisite } from '../../../components/Visite';
import { apiError, extractList } from '../../../utils/reservation';
import { tr } from '../../../i18n';
import { PREFIXE_CACHE_RESERVATIONS, cleCache, ETAPES_RESERVATIONS } from './constantes';

export default function useReservations() {
  const { user } = useAuth();
  const { showToast, showConfirm, showAlert } = useNotification();
  const { active: visiteActive, dejaVue, demarrer } = useVisite();

  const isClient = user?.type_compte !== 'prestataire';
  const listUrl = isClient ? '/reservations/' : '/reservations/?role=prestataire';

  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null); // ex. « cancel-5 »
  const hasDataRef = useRef(false);

  const saveList = useCallback((list) => {
    setReservations(list);
    hasDataRef.current = list.length > 0;
    AsyncStorage.setItem(cleCache(user), JSON.stringify(list)).catch(() => {});
  }, [user]);

  const updateOne = useCallback((id, patch) => {
    setReservations((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, ...patch } : r));
      AsyncStorage.setItem(cleCache(user), JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [user]);

  // Chargement réseau : l'état n'est modifié qu'une fois la réponse reçue
  const charger = useCallback(
    async ({ silent = false } = {}) => {
      if (!user) return;
      try {
        const res = await api.get(listUrl);
        saveList(extractList(res.data));
        setError(null);
      } catch {
        if (!silent) setError(tr('Erreur de connexion. Impossible de charger vos données.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, listUrl, saveList]
  );

  /** pull : rafraîchissement demandé (geste ou bouton) ; silent : sans message d'erreur. */
  const fetchReservations = useCallback(
    ({ pull = false, silent = false } = {}) => {
      if (pull) setRefreshing(true);
      return charger({ silent });
    },
    [charger]
  );

  // Affichage immédiat du cache, puis rafraîchissement réseau.
  // (Un changement de compte ou de rôle remonte toute l'application : pas de mélange possible.)
  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    AsyncStorage.removeItem(PREFIXE_CACHE_RESERVATIONS).catch(() => {}); // ancien cache commun à tous les comptes
    AsyncStorage.getItem(cleCache(user))
      .then((cached) => {
        if (cancelled || !cached || hasDataRef.current) return;
        const list = JSON.parse(cached);
        if (Array.isArray(list) && list.length) {
          setReservations(list);
          setLoading(false);
        }
      })
      .catch(() => {})
      .finally(() => !cancelled && charger());
    return () => {
      cancelled = true;
    };
  }, [user, charger]);

  // Guide de découverte de la page (première visite, une fois les données chargées)
  useEffect(() => {
    if (loading || visiteActive || !user) return undefined;
    const role = `reservations_${isClient ? 'client' : 'prestataire'}`;
    let annule = false;
    dejaVue(role).then((vue) => {
      if (!vue && !annule) setTimeout(() => !annule && demarrer(role, ETAPES_RESERVATIONS), 500);
    });
    return () => {
      annule = true;
    };
  }, [loading, visiteActive, user, isClient, dejaVue, demarrer]);

  // Filet de sécurité (le temps réel passe par le WebSocket) : toutes les 60 s, app au premier plan
  useEffect(() => {
    if (!user) return undefined;
    const interval = setInterval(() => AppState.currentState === 'active' && fetchReservations({ silent: true }), 60000);
    return () => clearInterval(interval);
  }, [user, fetchReservations]);

  // Temps réel via WebSocket
  useEffect(
    () =>
      on('ws_message', (data) => {
        if (data?.type === 'reservation_status_update' && data.reservation_id) {
          api
            .get(`/reservations/${data.reservation_id}/`)
            .then((res) => updateOne(res.data.id, res.data))
            .catch(() => fetchReservations({ silent: true }));
        } else if (data?.type === 'notification' || String(data?.notif_type || '').includes('reservation')) {
          fetchReservations({ silent: true });
        }
      }),
    [fetchReservations, updateOne]
  );

  /* ── Actions ─────────────────────────────────────────────────────────── */
  const patchStatut = async (id, statut, key, typeSucces, successMsg, errMsg) => {
    setActionLoading(`${key}-${id}`);
    try {
      const res = await api.patch(`/reservations/${id}/`, { statut });
      updateOne(id, res.data?.id ? res.data : { statut });
      showToast(successMsg, typeSucces === 'error' ? 'error' : 'success');
    } catch (e) {
      showToast(apiError(e, errMsg), 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const annuler = async (item) => {
    if (!(await showConfirm(tr('Confirmer l\'annulation ?'), tr('Annuler')))) return;
    patchStatut(item.id, 'annulee', 'cancel', 'info', tr('La réservation a été annulée.'), tr('Impossible d\'annuler cette réservation.'));
  };

  const confirmer = async (item) => {
    setActionLoading(`confirm-${item.id}`);
    try {
      const res = await api.post(`/reservations/${item.id}/confirmer/`);
      updateOne(item.id, res.data);
      showToast(tr('Demande de réservation confirmée.'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Impossible de confirmer cette réservation.')), 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const refuser = async (item) => {
    if (!(await showConfirm(tr('Refuser cette demande ?'), tr('Refuser')))) return;
    patchStatut(item.id, 'refusee', 'refuse', 'info', tr('La réservation a été refusée.'), tr('Impossible de refuser cette réservation.'));
  };

  const terminer = async (item) => {
    let msg = tr('Confirmer que l\'intervention est terminée ? La commission de la plateforme sera déduite de votre solde.');
    if (isClient) {
      msg = item.client_se_deplace
        ? tr('Confirmer que la prestation a eu lieu ? Les fonds seront libérés au prestataire.')
        : tr('Confirmer que l\'intervention est terminée ? Les fonds seront libérés au prestataire.');
    }
    if (!(await showConfirm(msg, item.client_se_deplace ? tr('Intervenu') : tr('Terminer')))) return;
    patchStatut(
      item.id,
      'terminee',
      'complete',
      'success',
      tr('Prestation marquée comme terminée. Merci pour votre confiance !'),
      tr('Impossible de marquer comme terminée.')
    );
  };

  /** Fixe le prix final (prestataire). Renvoie true si c'est fait. */
  const fixerPrix = async (item, saisie) => {
    const price = Number(String(saisie).replace(/\s/g, ''));
    if (!Number.isInteger(price) || price < 100 || price > 2000000) {
      showToast(tr('Montant invalide : nombre entier entre 100 et 2 000 000 FCFA.'), 'warning');
      return false;
    }
    setActionLoading(`fix-${item.id}`);
    try {
      const res = await api.post(`/reservations/${item.id}/fixer_prix/`, { montant: price });
      updateOne(item.id, res.data?.id ? res.data : { montant: price, prix_fixe: true, statut: 'en_attente_paiement' });
      showToast(tr('Le prix a été fixé avec succès !'), 'success');
      return true;
    } catch (e) {
      showToast(apiError(e, tr('Impossible de fixer le prix.')), 'error');
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  // Suivi du paiement Mobile Money : le backend vérifie l'état directement auprès de PayGate
  const suiviRef = useRef(null);
  useEffect(() => () => suiviRef.current && clearInterval(suiviRef.current), []);
  const suivrePaiement = (identifier) => {
    if (!identifier) return;
    if (suiviRef.current) clearInterval(suiviRef.current);
    let essais = 0;
    suiviRef.current = setInterval(async () => {
      essais += 1;
      try {
        const res = await api.get('/paiement/statut/', { params: { identifier } });
        const statut = res.data?.statut;
        if (statut === 'confirme' || statut === 'echoue' || essais >= 24) {
          clearInterval(suiviRef.current);
          suiviRef.current = null;
          if (statut === 'confirme') showToast(tr('Paiement reçu : réservation confirmée.'), 'success');
          if (statut === 'echoue') showToast(tr('Le paiement a échoué ou a été annulé.'), 'error');
          fetchReservations({ silent: true });
        }
      } catch {
        // nouvel essai au prochain passage
      }
    }, 5000);
  };

  /** Lance le paiement Mobile Money. Renvoie null si c'est parti, sinon le message d'erreur. */
  const payer = async (item, telephone, methode) => {
    if (!telephone.trim()) return tr('Entrez votre numéro.');
    try {
      const res = await api.post('/paiement/initier/', {
        reservation_id: item.id,
        phone_number: telephone.trim(),
        network: methode, // le montant est calculé par le serveur
      });
      if (res.data?.simulation) {
        updateOne(item.id, { statut: 'confirmee' });
        showAlert(tr('Votre paiement a été confirmé.'), tr('Paiement confirmé'));
      } else {
        showAlert(
          tr('Validez la transaction sur votre téléphone. La réservation sera confirmée dès réception du paiement.'),
          tr('Paiement initié')
        );
        suivrePaiement(res.data?.identifier);
      }
      fetchReservations({ silent: true });
      return null;
    } catch (e) {
      return apiError(e, tr('Erreur de paiement.'));
    }
  };

  /** Déclare un litige. Renvoie null si c'est enregistré, sinon le message d'erreur. */
  const declarerLitige = async (item, motif, description) => {
    if (!motif) return tr('Le motif est obligatoire.');
    try {
      const res = await api.post(`/reservations/${item.id}/declarer-litige/`, { motif, description: description.trim() });
      updateOne(item.id, res.data?.id ? res.data : { statut: 'en_litige' });
      showAlert(tr('Le litige a bien été enregistré. L’argent reste bloqué le temps de régler le problème.'), tr('Litige déclaré'));
      return null;
    } catch (e) {
      return apiError(e, tr('Erreur lors de la déclaration du litige.'));
    }
  };

  return {
    user, isClient, reservations, loading, refreshing, error, fetchReservations,
    actionLoading, annuler, confirmer, refuser, terminer, fixerPrix, payer, declarerLitige,
  };
}
