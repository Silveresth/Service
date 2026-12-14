/* Données et actions du tableau de bord prestataire (sans affichage) :
   chargement, rafraîchissement temps réel, actions sur les réservations. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import api from '../../../api/axios';
import { on } from '../../../utils/events';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { apiError, extractList, fmtMontant } from '../../../utils/reservation';
import { tr } from '../../../i18n';
import { unSeul } from '../../../utils/unSeul';

export default function useTableauDeBord() {
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [stats, setStats] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [historiqueRetraits, setHistoriqueRetraits] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [statutActivite, setStatutActivite] = useState('disponible');
  const [verification, setVerification] = useState('non_verifie');
  const [actionEnCours, setActionEnCours] = useState(null); // ex. « confirm-12 »

  const appliquerStats = useCallback((s) => {
    if (!s) return;
    setStats(s);
    setPortfolio(s.portfolio || []);
    if (s.statut_activite) setStatutActivite(s.statut_activite);
    if (s.statut_verification) setVerification(s.statut_verification);
  }, []);

  // Lecture réseau : l'état n'est modifié qu'à la réponse (silencieux : sans l'historique des retraits)
  const lire = useCallback(
    ({ silencieux = false } = {}) => {
      if (!user) return Promise.resolve();
      return Promise.all([
        api.get('/prestataires/stats/').catch(() => null),
        api.get('/reservations/?role=prestataire').catch(() => null),
        silencieux ? Promise.resolve(null) : api.get('/retraits/').catch(() => null),
      ])
        .then(([statsRes, resRes, retraitRes]) => {
          if (statsRes?.data) appliquerStats(statsRes.data);
          if (resRes) setReservations(extractList(resRes.data));
          if (retraitRes) setHistoriqueRetraits(extractList(retraitRes.data));
        })
        .finally(() => {
          setChargement(false);
          setRafraichissement(false);
        });
    },
    [user, appliquerStats]
  );

  /** pull : rafraîchissement demandé (geste ou bouton), avec son indicateur. */
  const charger = useCallback(
    ({ pull = false, silencieux = false } = {}) => {
      if (pull) setRafraichissement(true);
      return lire({ silencieux });
    },
    [lire]
  );

  useEffect(() => {
    lire();
  }, [lire]);

  // Filet de sécurité (le temps réel passe par le WebSocket) : toutes les 60 s, app au premier plan
  useEffect(() => {
    const minuteur = setInterval(() => AppState.currentState === 'active' && charger({ silencieux: true }), 60000);
    return () => clearInterval(minuteur);
  }, [charger]);

  // Solde, gains et compteurs : seule la statistique est relue (après une mission terminée…)
  const lireStats = useCallback(
    () => api.get('/prestataires/stats/').then((r) => appliquerStats(r.data)).catch(() => {}),
    [appliquerStats]
  );

  const reservationsRef = useRef(reservations);
  useEffect(() => {
    reservationsRef.current = reservations;
  }, [reservations]);
  const remplacer = useCallback((id, data, { ajouter = false } = {}) =>
    setReservations((prec) => {
      if (!prec.some((r) => r.id === id)) return ajouter && data?.id ? [data, ...prec] : prec;
      return prec.map((r) => (r.id === id ? (data?.id ? data : { ...r, ...data }) : r));
    }), []);

  // Temps réel :
  // - statut changé : seule la réservation concernée est relue (ajoutée si c'est une nouvelle
  //   demande), puis les statistiques ; rien si l'écran affiche déjà ce statut (écho de sa propre action) ;
  // - autre notification : UN rechargement groupé, sauf si un statut vient d'arriver.
  useEffect(() => {
    let minuteurStats = null;
    let minuteurTout = null;
    let derniereMaj = 0;
    const arreter = on('ws_message', (data) => {
      if (data?.type === 'reservation_status_update' && data.reservation_id) {
        derniereMaj = Date.now();
        const id = Number(data.reservation_id);
        const locale = reservationsRef.current.find((r) => r.id === id);
        if (locale && locale.statut === data.statut) return;
        api
          .get(`/reservations/${id}/`)
          // Nouvelle demande ajoutée seulement si l'artisan n'en est pas le client
          .then((res) => remplacer(id, res.data, { ajouter: res.data.client?.user?.id !== user?.id }))
          .catch(() => {});
        clearTimeout(minuteurStats);
        minuteurStats = setTimeout(lireStats, 1500);
      } else if ((data?.type === 'notification' && data.notif_type !== 'chat') || data?.type === 'ws_reconnecte') {
        clearTimeout(minuteurTout);
        minuteurTout = setTimeout(() => {
          if (Date.now() - derniereMaj > 3000) charger({ silencieux: true });
        }, 1500);
      }
    });
    return () => {
      arreter();
      clearTimeout(minuteurStats);
      clearTimeout(minuteurTout);
    };
  }, [charger, lireStats, remplacer, user?.id]);

  /** Exécute une action sur une réservation avec indicateur de chargement et messages. */
  // unSeul : un double appui ne relance pas une action sur la même réservation
  const agir = (cle, action, { succes, echec, typeSucces = 'success' }) => unSeul(`tdb-${cle.split('-').pop()}`, async () => {
    setActionEnCours(cle);
    try {
      await action();
      if (succes) showToast(succes, typeSucces);
    } catch (e) {
      showToast(apiError(e, echec), 'error');
    } finally {
      setActionEnCours(null);
    }
  });

  const changerStatut = async (suivant) => {
    if (suivant === statutActivite) return;
    const precedent = statutActivite;
    setStatutActivite(suivant);
    try {
      await api.post('/prestataires/modifier_statut/', { statut_activite: suivant });
      showToast(tr('Statut mis à jour'), 'success');
    } catch (e) {
      setStatutActivite(precedent);
      showToast(apiError(e, tr('Impossible de mettre à jour le statut.')), 'error');
    }
  };

  const confirmer = (r) =>
    agir(`confirm-${r.id}`, async () => remplacer(r.id, (await api.post(`/reservations/${r.id}/confirmer/`)).data), {
      succes: tr('Réservation confirmée !'),
      echec: tr('Impossible de confirmer.'),
    });

  const refuser = async (r) => {
    if (!(await showConfirm(tr('Refuser cette demande ?'), tr('Refuser')))) return;
    await agir(
      `refuse-${r.id}`,
      async () => {
        const res = await api.patch(`/reservations/${r.id}/`, { statut: 'refusee' });
        remplacer(r.id, res.data?.id ? res.data : { statut: 'refusee' });
      },
      { succes: tr('Demande refusée.'), echec: tr('Impossible de refuser.'), typeSucces: 'info' }
    );
  };

  const terminer = async (r) => {
    if (!(await showConfirm(tr('Marquer la mission comme terminée ?'), tr('Terminer')))) return;
    await agir(
      `complete-${r.id}`,
      async () => {
        const res = await api.patch(`/reservations/${r.id}/`, { statut: 'terminee' });
        remplacer(r.id, res.data?.id ? res.data : { statut: 'terminee' });
        lireStats(); // gains et solde changent
      },
      { succes: tr('Mission terminée !'), echec: tr('Impossible de valider la fin de mission.') }
    );
  };

  /** Fixe le prix final ; les remarques partent dans la discussion. Renvoie true si c'est fait. */
  const envoyerDevis = (r, montant, remarques) => unSeul(`tdb-${r.id}`, async () => {
    try {
      const res = await api.post(`/reservations/${r.id}/fixer_prix/`, { montant });
      remplacer(r.id, res.data);
      if (remarques.trim()) {
        api.post(`/reservations/${r.id}/messages/`, { contenu: `Devis : ${fmtMontant(montant)}\n${remarques.trim()}` }).catch(() => {});
      }
      showToast(tr('Devis envoyé ! En attente du paiement client.'), 'success');
      return true;
    } catch (e) {
      showToast(apiError(e, tr('Impossible d\'envoyer le devis.')), 'error');
      return false;
    }
  });

  // Réservations classées pour les onglets
  const demandes = reservations.filter((r) => r.statut === 'en_attente');
  const attentePaiement = reservations.filter((r) => r.statut === 'en_attente_paiement');
  const enCours = reservations.filter((r) => ['confirmee', 'en_cours'].includes(r.statut));
  const historique = reservations.filter((r) => ['terminee', 'annulee', 'refusee', 'en_litige'].includes(r.statut));

  return {
    user, stats, chargement, rafraichissement, charger,
    statutActivite, changerStatut,
    verification, setVerification,
    portfolio, setPortfolio,
    historiqueRetraits,
    reservations: { demandes, attentePaiement, enCours, historique, total: reservations.length },
    actionEnCours, confirmer, refuser, terminer, envoyerDevis,
  };
}
