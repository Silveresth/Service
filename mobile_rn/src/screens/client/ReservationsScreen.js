import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  AppState,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../../components/Header';
import MediaLightbox from '../../components/MediaLightbox';
import SkeletonList from '../../components/Skeleton';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { on } from '../../utils/events';
import {
  STEPS,
  getStatusCfg,
  isCash,
  fmtDate,
  fmtMontant,
  getReservationMedia,
  getClientName,
  getPrestataireName,
  getClientPhone,
  getPrestatairePhone,
  extractList,
  apiError,
} from '../../utils/reservation';
import { tr } from '../../i18n';
import { useVisite, useCibleVisite } from '../../components/Visite';

// Cache PAR COMPTE et PAR MODE (client / artisan) : jamais les réservations d'un autre compte
export const PREFIXE_CACHE_RESERVATIONS = 'sm_cached_reservations';
const cleCache = (user) => `${PREFIXE_CACHE_RESERVATIONS}_${user?.id || 'aucun'}_${user?.type_compte || ''}`;
// Mêmes statuts que le serveur (APPEL_STATUTS_AUTORISES)
const APPEL_STATUTS = ['en_attente_paiement', 'confirmee', 'en_cours', 'en_litige'];

// Étapes du guide de la page (clés de traduction)
const ETAPES_RESERVATIONS = [
  { cible: 'resa.filtres', titre: 'guide.resa_filtres.titre', texte: 'guide.resa_filtres.texte' },
  { cible: 'resa.liste', titre: 'guide.resa_liste.titre', texte: 'guide.resa_liste.texte' },
];

const TABS = [
  { id: 'TOUT', label: 'Toutes' },
  { id: 'en_attente', label: 'En attente' },
  { id: 'en_attente_paiement', label: 'À payer' },
  { id: 'confirmee', label: 'Confirmées' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'terminee', label: 'Terminées' },
  { id: 'annulee', label: 'Annulées' },
  { id: 'en_litige', label: 'Litiges' },
];

const LITIGE_MOTIFS = [
  'Travail non conforme',
  'Retard important',
  'Prestation non effectuée',
  'Comportement inapproprié',
  'Autre',
];

/* ── Barre de progression ────────────────────────────────────────────── */
function ProgressBar({ statut, theme }) {
  const isNeg = ['annulee', 'refusee'].includes(statut);
  const cur = STEPS.indexOf(statut);
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        {STEPS.map((s, i) => {
          const done = !isNeg && i <= cur;
          const active = !isNeg && i === cur;
          return (
            <React.Fragment key={s}>
              <View
                style={{
                  width: active ? 18 : 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: done ? (active ? '#10b981' : '#38bdf8') : theme.border,
                }}
              />
              {i < STEPS.length - 1 && (
                <View
                  style={{
                    flex: 1,
                    height: 2,
                    borderRadius: 1,
                    backgroundColor: done && i < cur ? '#38bdf8' : theme.border,
                  }}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
      {isNeg && (
        <Text style={{ color: '#ef4444', fontSize: 11, marginTop: 4, fontWeight: '700' }}>
          {tr(getStatusCfg(statut).label)}
        </Text>
      )}
    </View>
  );
}

export default function ReservationsScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm, showAlert } = useNotification();

  const isClient = user?.type_compte !== 'prestataire';
  const listUrl = isClient ? '/reservations/' : '/reservations/?role=prestataire';

  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('TOUT');
  const [actionLoading, setActionLoading] = useState(null); // ex: 'cancel-5'

  const [selectedId, setSelectedId] = useState(null);

  // Guide de découverte de la page (première visite, une fois les données chargées)
  const visite = useVisite();
  const refFiltres = useCibleVisite('resa.filtres');
  const refListe = useCibleVisite('resa.liste');
  const [lightboxMedia, setLightboxMedia] = useState(null);
  const [gpsDestination, setGpsDestination] = useState(null);

  // Paiement
  const [payModal, setPayModal] = useState(null);
  const [payPhone, setPayPhone] = useState('');
  const [payMethode, setPayMethode] = useState('tmoney');
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payError, setPayError] = useState('');

  // Litige
  const [litigeModal, setLitigeModal] = useState(null);
  const [litigeMotif, setLitigeMotif] = useState('');
  const [litigeDesc, setLitigeDesc] = useState('');
  const [litigeSubmitting, setLitigeSubmitting] = useState(false);
  const [litigeError, setLitigeError] = useState('');

  // Fixer le prix (prestataire)
  const [priceModal, setPriceModal] = useState(null);
  const [priceInput, setPriceInput] = useState('');

  const selected = reservations.find((r) => r.id === selectedId) || null;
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

  /* ── Fetch ─────────────────────────────────────────────────────────── */
  const fetchReservations = useCallback(
    async ({ pull = false, silent = false } = {}) => {
      if (!user) {
        setLoading(false);
        return;
      }
      if (pull) setRefreshing(true);
      if (!silent) setError(null);
      try {
        const res = await api.get(listUrl);
        saveList(extractList(res.data));
      } catch (err) {
        if (!silent) setError(tr('Erreur de connexion. Impossible de charger vos données.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, listUrl, saveList]
  );

  // Affichage immédiat du cache, puis rafraîchissement réseau
  useEffect(() => {
    let cancelled = false;
    if (!user) {
      fetchReservations();
      return undefined;
    }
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
      .catch(() => {});
    fetchReservations();
    return () => {
      cancelled = true;
    };
  }, [fetchReservations]);

  useEffect(() => {
    if (loading || visite.active || !user) return undefined;
    const role = `reservations_${isClient ? 'client' : 'prestataire'}`;
    let annule = false;
    visite.dejaVue(role).then((vue) => {
      if (!vue && !annule) setTimeout(() => !annule && visite.demarrer(role, ETAPES_RESERVATIONS), 500);
    });
    return () => {
      annule = true;
    };
  }, [loading]);

  // Changement de rôle : on vide pour éviter tout mélange de données
  useEffect(() => {
    setReservations([]);
    setSelectedId(null);
  }, [user?.type_compte]);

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

  const filtered = reservations.filter((r) => (activeTab === 'TOUT' ? true : r.statut === activeTab));

  /* ── Actions ───────────────────────────────────────────────────────── */
  const patchStatut = async (id, statut, key, successTitle, successMsg, errMsg) => {
    setActionLoading(`${key}-${id}`);
    try {
      const res = await api.patch(`/reservations/${id}/`, { statut });
      updateOne(id, res.data?.id ? res.data : { statut });
      showToast(successMsg, successTitle === 'error' ? 'error' : 'success');
    } catch (e) {
      showToast(apiError(e, errMsg), 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async (item) => {
    const ok = await showConfirm(tr('Confirmer l\'annulation ?'), tr('Annuler'));
    if (!ok) return;
    patchStatut(item.id, 'annulee', 'cancel', 'info', 'La réservation a été annulée.', "Impossible d'annuler cette réservation.");
  };

  const handleConfirmer = async (item) => {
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

  const handleRefuser = async (item) => {
    const ok = await showConfirm(tr('Refuser cette demande ?'), tr('Refuser'));
    if (!ok) return;
    patchStatut(item.id, 'refusee', 'refuse', 'info', 'La réservation a été refusée.', 'Impossible de refuser cette réservation.');
  };

  const handleComplete = async (item) => {
    const term = item.client_se_deplace ? 'Intervenu' : 'Terminé';
    const msg = isClient
      ? `Confirmer que l'intervention est ${term.toLowerCase()} ? Les fonds seront libérés au prestataire.`
      : "Confirmer que l'intervention est terminée ? La commission de la plateforme sera déduite de votre solde.";
    const ok = await showConfirm(msg, term);
    if (!ok) return;
    patchStatut(
      item.id,
      'terminee',
      'complete',
      'success',
      'Prestation marquée comme terminée. Merci pour votre confiance !',
      'Impossible de marquer comme terminée.'
    );
  };

  const submitPrice = async () => {
    const price = Number(String(priceInput).replace(/\s/g, ''));
    if (!Number.isInteger(price) || price < 100 || price > 2000000) {
      showToast(tr('Montant invalide : nombre entier entre 100 et 2 000 000 FCFA.'), 'warning');
      return;
    }
    const id = priceModal.id;
    setActionLoading(`fix-${id}`);
    try {
      const res = await api.post(`/reservations/${id}/fixer_prix/`, { montant: price });
      updateOne(id, res.data?.id ? res.data : { montant: price, prix_fixe: true, statut: 'en_attente_paiement' });
      setPriceModal(null);
      showToast(tr('Le prix a été fixé avec succès !'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Impossible de fixer le prix.')), 'error');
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
      } catch (e) {}
    }, 5000);
  };

  const handlePay = async () => {
    if (!payPhone.trim()) {
      setPayError(tr('Entrez votre numéro.'));
      return;
    }
    setPaySubmitting(true);
    setPayError('');
    try {
      const res = await api.post('/paiement/initier/', {
        reservation_id: payModal.id,
        phone_number: payPhone.trim(),
        network: payMethode, // le montant est calculé par le serveur
      });
      setPayModal(null);
      setSelectedId(null);
      if (res.data?.simulation) {
        updateOne(payModal.id, { statut: 'confirmee' });
        showAlert(tr('Votre paiement a été confirmé.'), tr('Paiement confirmé'));
      } else {
        showAlert(
          tr('Validez la transaction sur votre téléphone. La réservation sera confirmée dès réception du paiement.'),
          tr('Paiement initié')
        );
        suivrePaiement(res.data?.identifier);
      }
      fetchReservations({ silent: true });
    } catch (e) {
      setPayError(apiError(e, tr('Erreur de paiement.')));
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleDeclarerLitige = async () => {
    if (!litigeMotif) {
      setLitigeError(tr('Le motif est obligatoire.'));
      return;
    }
    setLitigeSubmitting(true);
    setLitigeError('');
    try {
      const res = await api.post(`/reservations/${litigeModal.id}/declarer-litige/`, {
        motif: litigeMotif,
        description: litigeDesc.trim(),
      });
      updateOne(litigeModal.id, res.data?.id ? res.data : { statut: 'en_litige' });
      setLitigeModal(null);
      setSelectedId(null);
      showAlert(tr('Le litige a bien été enregistré. L’argent reste bloqué le temps de régler le problème.'), tr('Litige déclaré'));
    } catch (e) {
      setLitigeError(apiError(e, tr('Erreur lors de la déclaration du litige.')));
    } finally {
      setLitigeSubmitting(false);
    }
  };

  const openGpsToAtelier = (item) => {
    setSelectedId(null);
    setGpsDestination({
      latitude: item.prestataire_latitude || 6.12558,
      longitude: item.prestataire_longitude || 1.232456,
      nom: `Atelier : ${getPrestataireName(item)}`,
      adresse: item.prestataire_adresse || "Adresse de l'atelier",
      telephone: getPrestatairePhone(item),
      reservationId: APPEL_STATUTS.includes(item.statut) ? item.id : null,
      correspondant: getPrestataireName(item),
    });
  };

  const openGpsToClient = (item) => {
    setSelectedId(null);
    setGpsDestination({
      latitude: item.latitude,
      longitude: item.longitude,
      nom: `Client : ${getClientName(item)}`,
      adresse: item.lieu || 'Adresse du client',
      telephone: getClientPhone(item),
      reservationId: APPEL_STATUTS.includes(item.statut) ? item.id : null,
      correspondant: getClientName(item),
    });
  };

  /* ── Boutons d'action (mêmes règles que la version Capacitor + backend) ── */
  const renderActions = (item, compact) => {
    const btn = [styles.actBtn, compact && styles.actBtnCompact];
    const txt = [styles.actBtnText, compact && { fontSize: 11 }];
    const loadingKey = (k) => actionLoading === `${k}-${item.id}`;
    const closed = ['terminee', 'annulee', 'refusee'].includes(item.statut);
    const cash = isCash(item.moyen_paiement);
    const priceSet = item.prix_fixe || Number(item.montant) > 0;
    const canCancel = isClient
      ? ['en_attente', 'en_attente_paiement', 'confirmee'].includes(item.statut)
      : ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut);
    const canComplete = isClient
      ? ['confirmee', 'en_cours'].includes(item.statut) && priceSet && !cash
      : cash && priceSet && ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut);
    const chatVisible =
      (item.confirmation || ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut)) &&
      item.statut !== 'terminee';

    return (
      <>
        {chatVisible && (
          <TouchableOpacity
            style={[btn, { backgroundColor: theme.surface }]}
            onPress={() => navigation.navigate('Chat', { reservationId: item.id })}
          >
            <Ionicons name="chatbubbles" size={14} color="#38bdf8" />
            <Text style={[txt, { color: theme.textMain }]}>{tr('Message')}</Text>
          </TouchableOpacity>
        )}

        {APPEL_STATUTS.includes(item.statut) && (
          <TouchableOpacity
            style={[btn, { backgroundColor: theme.surface }]}
            onPress={() => {
              setSelectedId(null);
              navigation.navigate('Call', {
                reservationId: item.id,
                correspondant: isClient ? getPrestataireName(item) : getClientName(item),
              });
            }}
            accessibilityLabel={tr('Appel audio dans l\'application')}
          >
            <Ionicons name="call" size={14} color="#10b981" />
            <Text style={[txt, { color: theme.textMain }]}>{tr('Appeler')}</Text>
          </TouchableOpacity>
        )}

        {isClient && item.client_se_deplace && !closed && (
          <TouchableOpacity style={[btn, { backgroundColor: '#0284c7' }]} onPress={() => openGpsToAtelier(item)}>
            <Ionicons name="compass" size={14} color="#ffffff" />
            <Text style={[txt, { color: '#ffffff' }]}>{tr('S\'y rendre')}</Text>
          </TouchableOpacity>
        )}

        {!isClient && !item.client_se_deplace && item.latitude && item.longitude && !closed && (
          <TouchableOpacity style={[btn, { backgroundColor: '#0284c7' }]} onPress={() => openGpsToClient(item)}>
            <Ionicons name="compass" size={14} color="#ffffff" />
            <Text style={[txt, { color: '#ffffff' }]}>{tr('S\'y rendre (GPS)')}</Text>
          </TouchableOpacity>
        )}

        {isClient && item.statut === 'en_attente_paiement' && !cash && item.prix_fixe && (
          <TouchableOpacity
            style={[btn, { backgroundColor: theme.primary }]}
            onPress={() => {
              setPayModal(item);
              setPayPhone('');
              setPayError('');
            }}
          >
            <Ionicons name="card" size={14} color="#ffffff" />
            <Text style={[txt, { color: '#ffffff' }]}>{tr('Payer')}</Text>
          </TouchableOpacity>
        )}

        {!isClient && item.statut === 'en_attente' && (
          <>
            <TouchableOpacity
              style={[btn, { backgroundColor: '#10b981' }]}
              onPress={() => handleConfirmer(item)}
              disabled={loadingKey('confirm')}
            >
              {loadingKey('confirm') ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={[txt, { color: '#ffffff' }]}>{tr('Confirmer')}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              style={[btn, styles.dangerBtn]}
              onPress={() => handleRefuser(item)}
              disabled={loadingKey('refuse')}
            >
              {loadingKey('refuse') ? (
                <ActivityIndicator size="small" color="#ef4444" />
              ) : (
                <Text style={[txt, { color: '#ef4444' }]}>{tr('Refuser')}</Text>
              )}
            </TouchableOpacity>
          </>
        )}

        {canCancel && (
          <TouchableOpacity style={[btn, styles.dangerBtn]} onPress={() => handleCancel(item)} disabled={loadingKey('cancel')}>
            {loadingKey('cancel') ? (
              <ActivityIndicator size="small" color="#ef4444" />
            ) : (
              <>
                <Ionicons name="close-circle-outline" size={14} color="#ef4444" />
                <Text style={[txt, { color: '#ef4444' }]}>{tr('Annuler')}</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {!isClient && item.confirmation && !item.prix_fixe && ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut) && (
          <TouchableOpacity
            style={[btn, { backgroundColor: '#10b981' }]}
            onPress={() => {
              setPriceModal(item);
              setPriceInput(Number(item.montant) > 0 ? String(item.montant) : '');
            }}
          >
            <Ionicons name="pricetag" size={14} color="#ffffff" />
            <Text style={[txt, { color: '#ffffff' }]}>{tr('Fixer le prix')}</Text>
          </TouchableOpacity>
        )}

        {canComplete && (
          <TouchableOpacity
            style={[btn, { backgroundColor: '#10b981' }]}
            onPress={() => handleComplete(item)}
            disabled={loadingKey('complete')}
          >
            {loadingKey('complete') ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="flag" size={14} color="#ffffff" />
                <Text style={[txt, { color: '#ffffff' }]}>{item.client_se_deplace ? tr('Intervenu') : tr('Terminer')}</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {isClient && ['confirmee', 'en_cours'].includes(item.statut) && (
          <TouchableOpacity
            style={[btn, styles.dangerBtn]}
            onPress={() => {
              setSelectedId(null);
              setLitigeModal(item);
              setLitigeMotif('');
              setLitigeDesc('');
              setLitigeError('');
            }}
          >
            <Ionicons name="warning" size={14} color="#ef4444" />
            <Text style={[txt, { color: '#ef4444' }]}>{tr('Litige')}</Text>
          </TouchableOpacity>
        )}

        {isClient && item.statut === 'terminee' && !item.evaluation_id && (
          <TouchableOpacity
            style={[btn, { backgroundColor: '#f59e0b' }]}
            onPress={() => {
              setSelectedId(null);
              navigation.navigate('Evaluer', { reservationId: item.id, serviceId: item.service?.id });
            }}
          >
            <Ionicons name="star" size={14} color="#ffffff" />
            <Text style={[txt, { color: '#ffffff' }]}>{tr('Évaluer')}</Text>
          </TouchableOpacity>
        )}
      </>
    );
  };

  const renderInfoBanners = (item) => (
    <>
      {isCash(item.moyen_paiement) && item.statut === 'confirmee' && (
        <View style={[styles.infoBanner, { backgroundColor: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.2)' }]}>
          <Text style={{ color: '#10b981', fontSize: 12, fontWeight: '600' }}>
            {tr('Paiement en espèces — à régler directement au prestataire')}
          </Text>
        </View>
      )}
      {item.statut === 'en_attente_paiement' && !isCash(item.moyen_paiement) && !item.prix_fixe && (
        <View style={[styles.infoBanner, { backgroundColor: 'rgba(245,158,11,0.08)', borderColor: 'rgba(245,158,11,0.2)' }]}>
          <Text style={{ color: '#f59e0b', fontSize: 12, fontWeight: '600' }}>
            {tr('En attente du prix final — le prestataire doit fixer le montant de la prestation avant que vous ne puissiez payer.')}
          </Text>
        </View>
      )}
    </>
  );

  const renderMediaSection = (item) => {
    const { photos, video, audio } = getReservationMedia(item);
    if (!photos.length && !video && !audio) return null;
    return (
      <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
        <Text style={[styles.detailLabel, { color: theme.textSub, marginBottom: 8 }]}>{tr('FICHIERS JOINTS À LA DEMANDE')}</Text>
        {photos.length > 0 && (
          <View style={styles.photoGrid}>
            {photos.map((url, idx) => (
              <TouchableOpacity key={idx} onPress={() => setLightboxMedia({ url, type: 'image' })} style={styles.photoGridItem}>
                <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} />
              </TouchableOpacity>
            ))}
          </View>
        )}
        {!!video && (
          <TouchableOpacity style={styles.mediaRowBtn} onPress={() => setLightboxMedia({ url: video, type: 'video' })}>
            <Ionicons name="play-circle" size={22} color="#f59e0b" />
            <Text style={{ color: theme.textMain, fontSize: 13, fontWeight: '600' }}>{tr('Ouvrir la vidéo')}</Text>
          </TouchableOpacity>
        )}
        {!!audio && (
          <TouchableOpacity style={styles.mediaRowBtn} onPress={() => setLightboxMedia({ url: audio, type: 'audio' })}>
            <Ionicons name="mic" size={20} color="#10b981" />
            <Text style={{ color: theme.textMain, fontSize: 13, fontWeight: '600' }}>{tr('Écouter le message vocal')}</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  /* ── Non connecté ──────────────────────────────────────────────────── */
  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <Header title={tr('Mes Réservations')} showBack={false} navigation={navigation} />
        <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border, margin: 16 }]}>
          <Ionicons name="lock-closed" size={44} color={theme.textSub} />
          <Text style={[styles.emptyTitle, { color: theme.textMain }]}>{tr('Connexion requise')}</Text>
          <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
            {tr('Vous devez être connecté pour accéder à vos réservations.')}
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.primaryBtnText}>{tr('Se connecter')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={isClient ? tr('Mes Réservations') : tr('Missions & Réservations')}
        showBack={false}
        navigation={navigation}
        onRefresh={() => fetchReservations({ pull: true })}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => fetchReservations({ pull: true })} tintColor={theme.primary} />
        }
      >
        <Text style={[styles.pageTitle, { color: theme.textMain }]}>{tr('Suivi des demandes')}</Text>
        <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
          {reservations.length > 0
            ? tr('{0} réservation{1} au total', [reservations.length, reservations.length > 1 ? 's' : ''])
            : tr('Aucune réservation pour l\'instant')}
        </Text>

        {!!error && (
          <View style={styles.errorBanner}>
            <Ionicons name="cloud-offline" size={18} color="#ef4444" />
            <Text style={{ color: '#fca5a5', fontSize: 13, flex: 1 }}>{tr(error)}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => fetchReservations()}>
              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>{tr('Réessayer')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Onglets de statut */}
        <View ref={refFiltres} collapsable={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} contentContainerStyle={{ gap: 8 }}>
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            const count = tab.id === 'TOUT' ? 0 : reservations.filter((r) => r.statut === tab.id).length;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[
                  styles.tabChip,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                ]}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text style={[styles.tabChipText, { color: theme.textMain }, isSelected && { color: '#ffffff', fontWeight: '800' }]}>
                  {tr(tab.label)}
                </Text>
                {count > 0 && (
                  <View style={[styles.tabCount, { backgroundColor: isSelected ? 'rgba(255,255,255,0.25)' : 'rgba(16,185,129,0.2)' }]}>
                    <Text style={{ color: isSelected ? '#ffffff' : '#10b981', fontSize: 10, fontWeight: '800' }}>{count}</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
        </View>

        {loading ? (
          <SkeletonList count={4} lines={3} />
        ) : filtered.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="file-tray-outline" size={48} color={theme.textSub} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>
              {tr('Aucune réservation')} {activeTab !== 'TOUT' ? `« ${TABS.find((t) => t.id === activeTab)?.label} »` : ''}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
              {activeTab === 'TOUT' ? tr('Commencez par trouver un prestataire !') : tr('Modifiez le filtre pour voir d\'autres demandes.')}
            </Text>
            {activeTab === 'TOUT' && isClient && (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: theme.primary, marginTop: 16 }]}
                onPress={() => navigation.navigate('Services')}
              >
                <Ionicons name="search" size={16} color="#ffffff" />
                <Text style={styles.primaryBtnText}>{tr('Trouver un artisan')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={{ gap: 12 }} ref={refListe} collapsable={false}>
            {filtered.map((item) => {
              const cfg = getStatusCfg(item.statut);
              const dateStr = fmtDate(item.date_debut);
              const otherParty = isClient ? getPrestataireName(item) : getClientName(item);
              const { photos, video, audio } = getReservationMedia(item);
              const hasMedia = photos.length > 0 || video || audio;
              const mp = item.moyen_paiement;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.resCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                  onPress={() => setSelectedId(item.id)}
                  activeOpacity={0.85}
                >
                  <View style={styles.resCardHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.resServiceTitle, { color: theme.textMain }]} numberOfLines={1}>
                        {item.service?.nom || tr('Service général')}
                      </Text>
                      <Text style={{ color: '#38bdf8', fontSize: 12, fontWeight: '700', marginTop: 2 }}>
                        {isClient ? tr('Artisan : {0}', [otherParty]) : tr('Client : {0}', [otherParty])}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: `${cfg.color}18` }]}>
                      <Ionicons name={cfg.icon} size={13} color={cfg.color} />
                      <Text style={[styles.statusText, { color: cfg.color }]}>{tr(cfg.label)}</Text>
                    </View>
                  </View>

                  <View style={[styles.detailsBox, { backgroundColor: theme.surface }]}>
                    {!!dateStr && (
                      <View style={styles.resInfoRow}>
                        <Ionicons name="calendar-outline" size={14} color="#38bdf8" />
                        <Text style={[styles.infoText, { color: theme.textMain }]}>{dateStr}</Text>
                      </View>
                    )}
                    {!!item.lieu && (
                      <View style={styles.resInfoRow}>
                        <Ionicons name="location-outline" size={14} color="#38bdf8" />
                        <Text style={[styles.infoText, { color: theme.textMain }]} numberOfLines={1}>
                          {item.lieu}
                        </Text>
                      </View>
                    )}
                    <View style={[styles.resInfoRow, { justifyContent: 'space-between' }]}>
                      {Number(item.montant) > 0 ? (
                        <Text style={{ color: '#10b981', fontWeight: '800', fontSize: 13 }}>{fmtMontant(item.montant)}</Text>
                      ) : (
                        <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Sur devis')}</Text>
                      )}
                      {!!mp && (
                        <Text style={{ color: theme.textMuted, fontSize: 11 }}>{isCash(mp) ? tr('Espèces') : `${mp}`}</Text>
                      )}
                    </View>
                  </View>

                  {hasMedia && (
                    <View style={{ marginTop: 10 }}>
                      <Text style={{ color: theme.textSub, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>
                        {tr('Pièces jointes')}
                        {photos.length > 0 ? tr('·  {0} photo{1}', [photos.length, photos.length > 1 ? 's' : '']) : ''}
                        {video ? tr('·  vidéo') : ''}
                        {audio ? tr('·  vocal') : ''}
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                        {photos.slice(0, 3).map((url, pi) => (
                          <TouchableOpacity key={pi} onPress={() => setLightboxMedia({ url, type: 'image' })}>
                            <Image source={{ uri: url }} style={styles.thumb} />
                          </TouchableOpacity>
                        ))}
                        {photos.length > 3 && (
                          <View style={[styles.thumb, styles.thumbIcon, { backgroundColor: 'rgba(168,85,247,0.15)' }]}>
                            <Text style={{ color: '#a855f7', fontWeight: '800', fontSize: 12 }}>+{photos.length - 3}</Text>
                          </View>
                        )}
                        {!!video && (
                          <TouchableOpacity
                            style={[styles.thumb, styles.thumbIcon, { backgroundColor: 'rgba(245,158,11,0.15)' }]}
                            onPress={() => setLightboxMedia({ url: video, type: 'video' })}
                          >
                            <Ionicons name="play" size={20} color="#f59e0b" />
                          </TouchableOpacity>
                        )}
                        {!!audio && (
                          <TouchableOpacity
                            style={[styles.thumb, styles.thumbIcon, { backgroundColor: 'rgba(16,185,129,0.15)' }]}
                            onPress={() => setLightboxMedia({ url: audio, type: 'audio' })}
                          >
                            <Ionicons name="mic" size={20} color="#10b981" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  )}

                  <ProgressBar statut={item.statut} theme={theme} />
                  {renderInfoBanners(item)}

                  <View style={[styles.actionsWrap, { borderTopColor: theme.border }]}>{renderActions(item, true)}</View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ── Détails de la réservation ── */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={() => setSelectedId(null)}>
        <View style={styles.sheetOverlay}>
          <View style={[styles.sheetCard, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 16 }]}>
            {selected && (
              <>
                <View style={styles.modalHeaderRow}>
                  <View>
                    <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Détails de la réservation')}</Text>
                    <Text style={{ color: theme.textSub, fontSize: 12 }}>
                      {tr('Réf :')} {selected.reference}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedId(null)}>
                    <Ionicons name="close" size={24} color={theme.textSub} />
                  </TouchableOpacity>
                </View>

                <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ gap: 12, paddingBottom: 6 }}>
                  {(() => {
                    const cfg = getStatusCfg(selected.statut);
                    return (
                      <View style={[styles.statusBanner, { backgroundColor: `${cfg.color}18`, borderColor: `${cfg.color}40` }]}>
                        <Ionicons name={cfg.icon} size={26} color={cfg.color} />
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: cfg.color, fontWeight: '800', fontSize: 14 }}>{tr(cfg.label)}</Text>
                          <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>{cfg.desc}</Text>
                        </View>
                      </View>
                    );
                  })()}

                  <ProgressBar statut={selected.statut} theme={theme} />

                  <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                    {[
                      { icon: 'briefcase-outline', label: tr('Service'), value: selected.service?.nom || 'Général' },
                      { icon: 'person-outline', label: tr('Prestataire'), value: getPrestataireName(selected) },
                      { icon: 'people-outline', label: tr('Client'), value: getClientName(selected) },
                      { icon: 'calendar-outline', label: tr('Date'), value: fmtDate(selected.date_debut) || '—' },
                      { icon: 'location-outline', label: tr('Lieu'), value: selected.lieu || '—' },
                      {
                        icon: 'cash-outline',
                        label: tr('Montant'),
                        value: Number(selected.montant) > 0 ? fmtMontant(selected.montant) : 'Sur devis — à confirmer',
                      },
                      {
                        icon: 'card-outline',
                        label: tr('Paiement'),
                        value: isCash(selected.moyen_paiement) ? 'Espèces (en main propre)' : selected.moyen_paiement || 'Non spécifié',
                      },
                    ].map((row) => (
                      <View key={row.label} style={[styles.infoRowLine, { borderBottomColor: theme.border }]}>
                        <Ionicons name={row.icon} size={16} color="#10b981" />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.detailLabel, { color: theme.textSub }]}>{tr(row.label)}</Text>
                          <Text style={{ color: theme.textMain, fontSize: 13, fontWeight: '600', marginTop: 1 }}>{row.value}</Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  {!!selected.paiement_details && (
                    <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                      <Text style={[styles.detailLabel, { color: theme.textSub, marginBottom: 8 }]}>{tr('DÉTAILS DE LA TRANSACTION')}</Text>
                      {[
                        ['Statut', (selected.paiement_details.statut || 'confirmé').toUpperCase()],
                        ['Méthode', selected.paiement_details.methode || 'Mobile Money'],
                        ['Référence', selected.paiement_details.transaction_ref],
                        ['Numéro payeur', selected.paiement_details.numero_client],
                        [
                          'Date',
                          selected.paiement_details.date_paiement
                            ? new Date(selected.paiement_details.date_paiement).toLocaleString('fr-FR')
                            : null,
                        ],
                      ]
                        .filter(([, v]) => !!v)
                        .map(([k, v]) => (
                          <View key={k} style={styles.kvRow}>
                            <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr(k)} :</Text>
                            <Text
                              style={{
                                color: k === 'Statut' ? (selected.paiement_details.statut === 'confirme' ? '#10b981' : '#f59e0b') : theme.textMain,
                                fontSize: 12,
                                fontWeight: '700',
                              }}
                            >
                              {v}
                            </Text>
                          </View>
                        ))}
                    </View>
                  )}

                  {!!selected.notes && (
                    <View style={[styles.detailBox, { backgroundColor: theme.surface }]}>
                      <Text style={[styles.detailLabel, { color: theme.textSub, marginBottom: 4 }]}>{tr('DESCRIPTION')}</Text>
                      <Text style={{ color: theme.textMain, fontSize: 13, lineHeight: 19 }}>{selected.notes}</Text>
                    </View>
                  )}

                  {selected.statut === 'en_litige' && !!selected.litige_motif && (
                    <View style={[styles.detailBox, { backgroundColor: 'rgba(180,83,9,0.1)' }]}>
                      <Text style={[styles.detailLabel, { color: '#b45309', marginBottom: 4 }]}>{tr('LITIGE')}</Text>
                      <Text style={{ color: theme.textMain, fontSize: 13, fontWeight: '700' }}>{selected.litige_motif}</Text>
                      {!!selected.litige_description && (
                        <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 4 }}>{selected.litige_description}</Text>
                      )}
                    </View>
                  )}

                  {renderMediaSection(selected)}
                  {renderInfoBanners(selected)}
                </ScrollView>

                <View style={[styles.actionsWrap, { borderTopColor: theme.border }]}>{renderActions(selected, false)}</View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Paiement ── */}
      <Modal visible={!!payModal} transparent animationType="fade" onRequestClose={() => setPayModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Paiement du service')}</Text>
              <TouchableOpacity onPress={() => setPayModal(null)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <View style={[styles.kvRow, styles.payRecap, { backgroundColor: theme.surface }]}>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>{payModal?.service?.nom || tr('Service')}</Text>
              <Text style={{ color: '#38bdf8', fontWeight: '800', fontSize: 14 }}>{fmtMontant(payModal?.montant)}</Text>
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('MÉTHODE')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              {[
                { val: 'tmoney', label: tr('TMoney') },
                { val: 'flooz', label: tr('Flooz') },
              ].map((m) => (
                <TouchableOpacity
                  key={m.val}
                  style={[
                    styles.methodBtn,
                    { borderColor: theme.border, backgroundColor: theme.surface },
                    payMethode === m.val && { borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.1)' },
                  ]}
                  onPress={() => setPayMethode(m.val)}
                >
                  <Text style={{ color: payMethode === m.val ? '#38bdf8' : theme.textMuted, fontWeight: '700', fontSize: 13 }}>{tr(m.label)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('NUMÉRO DE TÉLÉPHONE')}</Text>
            <View style={[styles.phoneRow, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
              <Text style={{ color: theme.textSub, fontSize: 14, paddingHorizontal: 12 }}>+228</Text>
              <TextInput
                style={{ flex: 1, color: theme.textMain, fontSize: 14, height: 44 }}
                keyboardType="phone-pad"
                placeholder="90 00 00 00"
                placeholderTextColor={theme.textSub}
                value={payPhone}
                onChangeText={setPayPhone}
              />
            </View>
            {!!payError && <Text style={styles.fieldError}>{tr(payError)}</Text>}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <TouchableOpacity style={[styles.secondaryBtn, { borderColor: theme.border }]} onPress={() => setPayModal(null)}>
                <Text style={{ color: theme.textMuted, fontWeight: '700' }}>{tr('Annuler')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryBtn, { backgroundColor: '#10b981', flex: 1 }]} onPress={handlePay} disabled={paySubmitting}>
                {paySubmitting ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primaryBtnText}>{tr('Payer maintenant')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Litige ── */}
      <Modal visible={!!litigeModal} transparent animationType="fade" onRequestClose={() => setLitigeModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: 'rgba(239,68,68,0.3)' }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: '#f87171' }]}>{tr('Déclarer un litige')}</Text>
              <TouchableOpacity onPress={() => setLitigeModal(null)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 14 }}>
              {tr('L’argent de cette réservation restera bloqué. L\'administration interviendra pour résoudre le conflit.')}
            </Text>

            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('MOTIF DU LITIGE')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {LITIGE_MOTIFS.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.motifChip,
                    { borderColor: theme.border, backgroundColor: theme.surface },
                    litigeMotif === m && { borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.12)' },
                  ]}
                  onPress={() => setLitigeMotif(m)}
                >
                  <Text style={{ color: litigeMotif === m ? '#ef4444' : theme.textMain, fontSize: 12, fontWeight: '700' }}>{tr(m)}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('DESCRIPTION DU PROBLÈME')}</Text>
            <TextInput
              style={[styles.textArea, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder={tr('Détaillez le problème rencontré avec le prestataire...')}
              placeholderTextColor={theme.textSub}
              multiline
              value={litigeDesc}
              onChangeText={setLitigeDesc}
            />
            {!!litigeError && <Text style={styles.fieldError}>{tr(litigeError)}</Text>}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity style={[styles.secondaryBtn, { borderColor: theme.border }]} onPress={() => setLitigeModal(null)}>
                <Text style={{ color: theme.textMuted, fontWeight: '700' }}>{tr('Annuler')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#dc2626', flex: 1 }]}
                onPress={handleDeclarerLitige}
                disabled={litigeSubmitting}
              >
                {litigeSubmitting ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.primaryBtnText}>{tr('Déclarer le litige')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Fixer le prix (prestataire) ── */}
      <Modal visible={!!priceModal} transparent animationType="fade" onRequestClose={() => setPriceModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Fixer le prix final')}</Text>
              <TouchableOpacity onPress={() => setPriceModal(null)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 12 }}>
              {tr('Pour')} {priceModal ? getClientName(priceModal) : ''} — {priceModal?.service?.nom || tr('service')}
            </Text>
            <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('MONTANT FINAL (FCFA)')}</Text>
            <TextInput
              style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              keyboardType="numeric"
              placeholder={tr('Ex : 15000')}
              placeholderTextColor={theme.textSub}
              value={priceInput}
              onChangeText={setPriceInput}
            />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
              <TouchableOpacity style={[styles.secondaryBtn, { borderColor: theme.border }]} onPress={() => setPriceModal(null)}>
                <Text style={{ color: theme.textMuted, fontWeight: '700' }}>{tr('Annuler')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#10b981', flex: 1 }]}
                onPress={submitPrice}
                disabled={!!priceModal && actionLoading === `fix-${priceModal.id}`}
              >
                {priceModal && actionLoading === `fix-${priceModal.id}` ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryBtnText}>{tr('Envoyer le prix')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <GPSNavigationModal destination={gpsDestination} onClose={() => setGpsDestination(null)} />
      <MediaLightbox media={lightboxMedia} onClose={() => setLightboxMedia(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  pageTitle: { fontSize: 20, fontWeight: '800', marginBottom: 2 },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.25)',
    backgroundColor: 'rgba(239,68,68,0.1)',
    marginBottom: 14,
  },
  retryBtn: { backgroundColor: '#ef4444', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  tabChipText: { fontSize: 12, fontWeight: '600' },
  tabCount: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  emptyCard: { borderRadius: 20, borderWidth: 1, padding: 32, alignItems: 'center', marginTop: 20 },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginTop: 10, textAlign: 'center' },
  resCard: { borderRadius: 16, borderWidth: 1, padding: 14 },
  resCardHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 10 },
  resServiceTitle: { fontSize: 14, fontWeight: '800' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4 },
  statusText: { fontSize: 11, fontWeight: '800' },
  detailsBox: { borderRadius: 12, padding: 10, gap: 5 },
  resInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoText: { fontSize: 12, flex: 1 },
  thumb: { width: 48, height: 48, borderRadius: 8 },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  infoBanner: { borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 10 },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
  actBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    flexGrow: 1,
    minWidth: '45%',
  },
  actBtnCompact: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 9, minWidth: 0 },
  actBtnText: { fontSize: 13, fontWeight: '800' },
  dangerBtn: { backgroundColor: 'rgba(239,68,68,0.1)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.25)' },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheetCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 20, maxHeight: '92%' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 22, borderWidth: 1, padding: 20 },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalTitle: { fontSize: 16, fontWeight: '800' },
  statusBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  detailBox: { padding: 12, borderRadius: 12 },
  detailLabel: { fontSize: 11, fontWeight: '700' },
  infoRowLine: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  kvRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  photoGridItem: { width: '31%', aspectRatio: 1, borderRadius: 10, overflow: 'hidden' },
  mediaRowBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  payRecap: { padding: 12, borderRadius: 12, marginBottom: 14 },
  inputLabel: { fontSize: 11, fontWeight: '700', marginBottom: 6, letterSpacing: 0.4 },
  methodBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10, borderWidth: 1.5 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 12 },
  input: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, height: 44, fontSize: 14 },
  textArea: { borderWidth: 1.5, borderRadius: 12, padding: 12, fontSize: 13, height: 100, textAlignVertical: 'top' },
  motifChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  fieldError: { color: '#ef4444', fontSize: 12, marginTop: 6 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  primaryBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  secondaryBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, borderWidth: 1 },
});
