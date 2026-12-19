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
import { apiError, extractList, numeroMobileMoney, MESSAGE_NUMERO_INVALIDE } from '../../../utils/reservation';
import { unSeul } from '../../../utils/unSeul';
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

  // Mise à jour d'une réservation ; ajout en tête si elle n'est pas encore dans la liste
  // (nouvelle demande reçue en temps réel)
  const updateOne = useCallback((id, patch, { ajouter = false } = {}) => {
    setReservations((prev) => {
      const connue = prev.some((r) => r.id === id);
      if (!connue && !(ajouter && patch?.id)) return prev;
      const next = connue ? prev.map((r) => (r.id === id ? { ...r, ...patch } : r)) : [patch, ...prev];
      hasDataRef.current = next.length > 0;
      AsyncStorage.setItem(cleCache(user), JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, [user]);
  const reservationsRef = useRef(reservations);
  useEffect(() => {
    reservationsRef.current = reservations;
  }, [reservations]);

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

  // Suivi du paiement Mobile Money : le temps réel (WebSocket) prévient dès que le paiement est
  // reçu ; en filet de sécurité, le serveur interroge PayGate toutes les 5 s (2 min au plus).
  const suiviRef = useRef(null); // { minuteur, id }
  const arreterSuivi = () => {
    if (suiviRef.current) clearInterval(suiviRef.current.minuteur);
    suiviRef.current = null;
  };
  useEffect(() => arreterSuivi, []);
  const annoncerPaiement = (statut) => {
    if (statut === 'confirme') showToast(tr('Paiement reçu : réservation confirmée.'), 'success');
    if (statut === 'echoue') showToast(tr('Le paiement a échoué ou a été annulé.'), 'error');
  };
  // Appelé par le temps réel : la réservation suivie a quitté « paiement requis »
  const finSuivi = (id, statut) => {
    if (suiviRef.current?.id !== id || !statut || statut === 'en_attente_paiement') return;
    arreterSuivi();
    if (statut === 'confirmee') annoncerPaiement('confirme');
  };

  // Temps réel via WebSocket.
  // - changement de statut : seule la réservation concernée est relue (ou ajoutée si nouvelle) ;
  //   rien n'est relu si l'écran affiche déjà ce statut (écho de sa propre action) ;
  // - autre notification : UN rechargement groupé, sauf si un statut vient d'arriver (déjà à jour).
  const derniereMajRef = useRef(0);
  useEffect(() => {
    let minuteur = null;
    const arreter = on('ws_message', (data) => {
      if (data?.type === 'reservation_status_update' && data.reservation_id) {
        derniereMajRef.current = Date.now();
        const id = Number(data.reservation_id);
        finSuivi(id, data.statut);
        const locale = reservationsRef.current.find((r) => r.id === id);
        if (locale && locale.statut === data.statut) return;
        api
          .get(`/reservations/${id}/`)
          // Ajoutée seulement si elle relève du rôle affiché (client ou artisan)
          .then((res) => updateOne(res.data.id, res.data, { ajouter: (res.data.client?.user?.id === user?.id) === isClient }))
          .catch(() => fetchReservations({ silent: true }));
      } else if ((data?.type === 'notification' && data.notif_type !== 'chat') || data?.type === 'ws_reconnecte') {
        clearTimeout(minuteur);
        minuteur = setTimeout(() => {
          if (Date.now() - derniereMajRef.current > 3000) fetchReservations({ silent: true });
        }, 1500);
      }
    });
    return () => {
      arreter();
      clearTimeout(minuteur);
    };
  }, [fetchReservations, updateOne, user?.id, isClient]); // eslint-disable-line react-hooks/exhaustive-deps -- finSuivi ne lit que des refs

  /* ── Actions ─────────────────────────────────────────────────────────── */
  // unSeul : un double appui ne relance pas la même action
  const patchStatut = (id, statut, key, typeSucces, successMsg, errMsg) => unSeul(`resa-${id}`, async () => {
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
  });

  const annuler = async (item) => {
    if (!(await showConfirm(tr('Confirmer l\'annulation ?'), tr('Annuler')))) return;
    return patchStatut(item.id, 'annulee', 'cancel', 'info', tr('La réservation a été annulée.'), tr('Impossible d\'annuler cette réservation.'));
  };

  const confirmer = (item) => unSeul(`resa-${item.id}`, async () => {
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
  });

  const refuser = async (item) => {
    if (!(await showConfirm(tr('Refuser cette demande ?'), tr('Refuser')))) return;
    return patchStatut(item.id, 'refusee', 'refuse', 'info', tr('La réservation a été refusée.'), tr('Impossible de refuser cette réservation.'));
  };

  const terminer = async (item) => {
    let msg = tr('Confirmer que l\'intervention est terminée ? La commission de la plateforme sera déduite de votre solde.');
    if (isClient) {
      msg = item.client_se_deplace
        ? tr('Confirmer que la prestation a eu lieu ? Les fonds seront libérés au prestataire.')
        : tr('Confirmer que l\'intervention est terminée ? Les fonds seront libérés au prestataire.');
    }
    if (!(await showConfirm(msg, item.client_se_deplace ? tr('Intervenu') : tr('Terminer')))) return;
    return patchStatut(
      item.id,
      'terminee',
      'complete',
      'success',
      tr('Prestation marquée comme terminée. Merci pour votre confiance !'),
      tr('Impossible de marquer comme terminée.')
    );
  };

  /** Fixe le prix final (prestataire). Renvoie true si c'est fait. */
  const fixerPrix = (item, saisie) => unSeul(`resa-${item.id}`, async () => {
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
  });

  const suivrePaiement = (identifier, id) => {
    if (!identifier) return;
    arreterSuivi();
    let essais = 0;
    const minuteur = setInterval(async () => {
      essais += 1;
      try {
        const res = await api.get('/paiement/statut/', { params: { identifier } });
        const statut = res.data?.statut;
        if (suiviRef.current?.minuteur !== minuteur) return; // déjà réglé par le temps réel
        if (statut === 'confirme' || statut === 'echoue' || essais >= 24) {
          arreterSuivi();
          annoncerPaiement(statut);
          // Seule la réservation payée est relue
          api.get(`/reservations/${id}/`).then((r) => updateOne(id, r.data)).catch(() => {});
        }
      } catch {
        // nouvel essai au prochain passage
      }
    }, 5000);
    suiviRef.current = { minuteur, id };
  };

  /** Lance le paiement Mobile Money. Renvoie null si c'est parti, sinon le message d'erreur. */
  const payer = (item, telephone, methode) => unSeul(`payer-${item.id}`, async () => {
    const numero = numeroMobileMoney(telephone);
    if (!numero) return tr(MESSAGE_NUMERO_INVALIDE);
    try {
      const res = await api.post('/paiement/initier/', {
        reservation_id: item.id,
        phone_number: numero,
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
        suivrePaiement(res.data?.identifier, item.id);
      }
      return null;
    } catch (e) {
      return apiError(e, tr('Erreur de paiement.'));
    }
  });

  /** Déclare un litige. Renvoie null si c'est enregistré, sinon le message d'erreur. */
  const declarerLitige = (item, motif, description) => unSeul(`litige-${item.id}`, async () => {
    if (!motif) return tr('Le motif est obligatoire.');
    try {
      const res = await api.post(`/reservations/${item.id}/declarer-litige/`, { motif, description: description.trim() });
      updateOne(item.id, res.data?.id ? res.data : { statut: 'en_litige' });
      showAlert(tr('Le litige a bien été enregistré. L’argent reste bloqué le temps de régler le problème.'), tr('Litige déclaré'));
      return null;
    } catch (e) {
      return apiError(e, tr('Erreur lors de la déclaration du litige.'));
    }
  });

  return {
    user, isClient, reservations, loading, refreshing, error, fetchReservations,
    actionLoading, annuler, confirmer, refuser, terminer, fixerPrix, payer, declarerLitige,
  };
}
