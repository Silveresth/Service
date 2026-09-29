import React, { useState, useEffect, useCallback } from 'react';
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
import * as ImagePicker from 'expo-image-picker';
import Header from '../../components/Header';
import { useVisite, useCibleVisite } from '../../components/Visite';
import SkeletonList from '../../components/Skeleton';
import MediaLightbox from '../../components/MediaLightbox';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { on } from '../../utils/events';
import {
  getStatusCfg,
  isCash,
  fmtMontant,
  getReservationMedia,
  getClientName,
  getClientPhone,
  getMediaUrl,
  extractList,
  apiError,
} from '../../utils/reservation';
import { tr } from '../../i18n';
import SelfieVerification from '../../components/SelfieVerification';

// Guide de découverte côté prestataire
const ETAPES_PRESTATAIRE = [
  { cible: 'cloche', titre: 'guide.notifications.titre', texte: 'guide.notifications.texte' },
  { cible: 'onglet.dashboard', titre: 'guide.dashboard.titre', texte: 'guide.dashboard.texte' },
  { cible: 'onglet.mes_services', titre: 'guide.mes_services.titre', texte: 'guide.mes_services.texte' },
  { cible: 'onglet.reservations', titre: 'guide.reservations.titre', texte: 'guide.reservations.texte' },
  { cible: 'onglet.messages', titre: 'guide.messages.titre', texte: 'guide.messages.texte' },
  { cible: 'assistant', titre: 'guide.assistant.titre', texte: 'guide.assistant.texte' },
  { cible: 'onglet.profil', titre: 'guide.profil.titre', texte: 'guide.profil.texte' },
];


/* ── Badges fidélité (identiques à la version Capacitor) ── */
const BADGES = [
  { level: 'Platine', min: 10, color: '#6366f1', icon: 'diamond' },
  { level: 'Or', min: 5, color: '#d97706', icon: 'trophy' },
  { level: 'Bronze', min: 0, color: '#92400e', icon: 'medal' },
];
const getBadge = (n) => BADGES.find((b) => (n || 0) >= b.min) || BADGES[2];

const STATUT_ACTIVITE = [
  { id: 'disponible', label: 'Disponible', color: '#10b981' },
  { id: 'occupe', label: 'Occupé', color: '#f59e0b' },
  { id: 'hors_ligne', label: 'Hors ligne', color: '#94a3b8' },
];

const KYC_CFG = {
  verifie: { label: 'Profil Vérifié ✓', color: '#10b981', icon: 'shield-checkmark' },
  en_cours: { label: 'Vérification en cours…', color: '#f59e0b', icon: 'hourglass' },
  rejete: { label: 'Dossier rejeté', color: '#ef4444', icon: 'close-circle' },
  non_verifie: { label: 'Identité non vérifiée', color: '#ef4444', icon: 'alert-circle' },
};

const fmtShort = (d) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

const toUpload = (asset, fallbackName) => ({
  uri: asset.uri,
  name: asset.fileName || `${fallbackName}_${Date.now()}.jpg`,
  type: asset.mimeType || 'image/jpeg',
});

export default function DashboardScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [stats, setStats] = useState(null);
  const [reservations, setReservations] = useState([]);
  const [retraitHistory, setRetraitHistory] = useState([]);
  const [portfolioItems, setPortfolioItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const visite = useVisite();
  const refCloche = useCibleVisite('cloche');

  useEffect(() => {
    if (loading || visite.active) return undefined;
    let annule = false;
    (async () => {
      if (visite.demande === 'prestataire' || !(await visite.dejaVue('prestataire'))) {
        setTimeout(() => !annule && visite.demarrer('prestataire', ETAPES_PRESTATAIRE), 600);
      }
    })();
    return () => {
      annule = true;
    };
  }, [loading, visite.demande]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('demandes');
  const [statutActivite, setStatutActivite] = useState('disponible');
  const [kycVerif, setKycVerif] = useState('non_verifie');
  const [actionLoading, setActionLoading] = useState(null);

  const [lightboxMedia, setLightboxMedia] = useState(null);
  const [gpsDestination, setGpsDestination] = useState(null);

  // Devis / prix final
  const [quoteDemande, setQuoteDemande] = useState(null);
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteDetails, setQuoteDetails] = useState('');
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Retrait
  const [showRetrait, setShowRetrait] = useState(false);
  const [retraitAmount, setRetraitAmount] = useState('');
  const [retraitMethode, setRetraitMethode] = useState('flooz');
  const [retraitNumero, setRetraitNumero] = useState('');
  const [retraitLoading, setRetraitLoading] = useState(false);
  const [retraitCodeInfo, setRetraitCodeInfo] = useState(null); // { canal, destination }
  const [retraitCode, setRetraitCode] = useState('');
  const [showRetraitHist, setShowRetraitHist] = useState(false);

  // KYC
  const [showKyc, setShowKyc] = useState(false);
  const [kycIdentite, setKycIdentite] = useState(null);
  const [kycVerso, setKycVerso] = useState(null);
  const [kycSelfie, setKycSelfie] = useState(null); // uri (caméra avant)
  const [kycAtelier, setKycAtelier] = useState(null);
  const [kycCertif, setKycCertif] = useState(null);
  const [kycUploading, setKycUploading] = useState(false);

  // Portfolio
  const [showPortfolio, setShowPortfolio] = useState(false);
  const [portfolioFiles, setPortfolioFiles] = useState([]);
  const [portfolioDesc, setPortfolioDesc] = useState('');
  const [portfolioLoading, setPortfolioLoading] = useState(false);

  const applyStats = useCallback((s) => {
    if (!s) return;
    setStats(s);
    setPortfolioItems(s.portfolio || []);
    if (s.statut_activite) setStatutActivite(s.statut_activite);
    if (s.statut_verification) setKycVerif(s.statut_verification);
  }, []);

  /* ── Chargement ─────────────────────────────────────────────────────── */
  const loadData = useCallback(
    async ({ pull = false, silent = false } = {}) => {
      if (!user) return;
      if (pull) setRefreshing(true);
      try {
        const [statsRes, resRes, retraitRes] = await Promise.all([
          api.get('/prestataires/stats/').catch(() => null),
          api.get('/reservations/?role=prestataire').catch(() => null),
          silent ? Promise.resolve(null) : api.get('/retraits/').catch(() => null),
        ]);
        if (statsRes?.data) applyStats(statsRes.data);
        if (resRes) setReservations(extractList(resRes.data));
        if (retraitRes) setRetraitHistory(extractList(retraitRes.data));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, applyStats]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filet de sécurité (le temps réel passe par le WebSocket) : toutes les 60 s, app au premier plan
  useEffect(() => {
    const interval = setInterval(() => AppState.currentState === 'active' && loadData({ silent: true }), 60000);
    return () => clearInterval(interval);
  }, [loadData]);

  // Temps réel via WebSocket
  useEffect(
    () =>
      on('ws_message', (data) => {
        if (data?.type === 'reservation_status_update' || data?.type === 'notification') loadData({ silent: true });
      }),
    [loadData]
  );

  const replaceReservation = (id, data) =>
    setReservations((prev) => prev.map((r) => (r.id === id ? (data?.id ? data : { ...r, ...data }) : r)));

  /* ── Statut d'activité ──────────────────────────────────────────────── */
  const handleStatutActivite = async (next) => {
    const prev = statutActivite;
    setStatutActivite(next);
    try {
      await api.post('/prestataires/modifier_statut/', { statut_activite: next });
      showToast(tr('Statut mis à jour'), 'success');
    } catch (e) {
      setStatutActivite(prev);
      showToast(apiError(e, tr('Impossible de mettre à jour le statut.')), 'error');
    }
  };

  /* ── Actions réservations ───────────────────────────────────────────── */
  const handleConfirmer = async (r) => {
    setActionLoading(`confirm-${r.id}`);
    try {
      const res = await api.post(`/reservations/${r.id}/confirmer/`);
      replaceReservation(r.id, res.data);
      showToast(tr('Réservation confirmée !'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Impossible de confirmer.')), 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRefuser = async (r) => {
    const ok = await showConfirm(tr('Refuser cette demande ?'), tr('Refuser'));
    if (!ok) return;
    setActionLoading(`refuse-${r.id}`);
    try {
      await api.patch(`/reservations/${r.id}/`, { statut: 'refusee' });
      replaceReservation(r.id, { statut: 'refusee' });
      showToast(tr('Demande refusée.'), 'info');
    } catch (e) {
      showToast(apiError(e, tr('Impossible de refuser.')), 'error');
    } finally {
      setActionLoading(null);
    }
  };


  const handleTerminer = async (r) => {
    const ok = await showConfirm(tr('Marquer la mission comme terminée ?'), tr('Terminer'));
    if (!ok) return;
    setActionLoading(`complete-${r.id}`);
    try {
      await api.patch(`/reservations/${r.id}/`, { statut: 'terminee' });
      replaceReservation(r.id, { statut: 'terminee' });
      showToast(tr('Mission terminée !'), 'success');
      loadData({ silent: true });
    } catch (e) {
      showToast(apiError(e, tr('Impossible de valider la fin de mission.')), 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const openQuote = (r) => {
    setQuoteDemande(r);
    setQuotePrice(Number(r.montant) > 0 ? String(r.montant) : '');
    setQuoteDetails('');
  };

  const handleSendProposal = async () => {
    const montant = Number(String(quotePrice).replace(/\s/g, ''));
    if (!Number.isInteger(montant) || montant < 100 || montant > 2000000) {
      showToast(tr('Tarif invalide : nombre entier entre 100 et 2 000 000 FCFA.'), 'warning');
      return;
    }
    setQuoteLoading(true);
    try {
      const res = await api.post(`/reservations/${quoteDemande.id}/fixer_prix/`, { montant });
      replaceReservation(quoteDemande.id, res.data);
      // Les remarques sont transmises au client via le chat
      if (quoteDetails.trim()) {
        api
          .post(`/reservations/${quoteDemande.id}/messages/`, {
            contenu: `Devis : ${fmtMontant(montant)}\n${quoteDetails.trim()}`,
          })
          .catch(() => {});
      }
      setQuoteDemande(null);
      showToast(tr('Devis envoyé ! En attente du paiement client.'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Impossible d\'envoyer le devis.')), 'error');
    } finally {
      setQuoteLoading(false);
    }
  };

  const handleIntervenir = (r) => {
    if (r.latitude && r.longitude) {
      setGpsDestination({
        latitude: r.latitude,
        longitude: r.longitude,
        nom: `Client : ${getClientName(r)}`,
        adresse: r.lieu || "Lieu d'intervention",
        telephone: getClientPhone(r),
      });
    } else {
      showToast(tr('Cette réservation n\'a pas de coordonnées GPS.'), 'warning');
    }
  };

  /* ── Retrait ────────────────────────────────────────────────────────── */
  const solde = Number(stats?.solde || 0);

  const fermerRetrait = () => {
    setShowRetrait(false);
    setRetraitCodeInfo(null);
    setRetraitCode('');
  };

  const handleRetrait = async () => {
    const montant = parseFloat(String(retraitAmount).replace(',', '.'));
    if (!montant || montant <= 0 || !Number.isInteger(montant)) {
      showToast(tr('Montant invalide (nombre entier de FCFA).'), 'warning');
      return;
    }
    if (montant < 100) {
      showToast(tr('Le montant minimum de retrait est de 100 FCFA.'), 'warning');
      return;
    }
    if (montant > solde) {
      showToast(tr('Solde insuffisant.'), 'warning');
      return;
    }
    if (!retraitNumero.trim()) {
      showToast(tr('Renseignez le numéro de paiement.'), 'warning');
      return;
    }
    setRetraitLoading(true);
    try {
      // Étape 1 : envoi du code de confirmation (double authentification)
      if (!retraitCodeInfo) {
        const res = await api.post('/comptes/envoyer-code/', { objet: 'retrait' });
        setRetraitCodeInfo(res.data);
        setRetraitCode('');
        return;
      }
      if (!/^\d{6}$/.test(retraitCode.trim())) {
        showToast(tr('Saisissez le code à 6 chiffres reçu.'), 'warning');
        return;
      }
      // Étape 2 : retrait confirmé par le code
      await api.post('/retraits/', {
        montant,
        methode: retraitMethode,
        numero_paiement: retraitNumero.trim(),
        code: retraitCode.trim(),
      });
      showToast(tr('Demande de retrait envoyée !'), 'success');
      fermerRetrait();
      setRetraitAmount('');
      setRetraitNumero('');
      loadData();
    } catch (e) {
      showToast(apiError(e, tr('Erreur lors du retrait.')), 'error');
    } finally {
      setRetraitLoading(false);
    }
  };

  /* ── KYC ────────────────────────────────────────────────────────────── */
  const pickDocument = async (setter, fromCamera) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Permission requise.'), 'warning');
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!res.canceled && res.assets?.[0]) setter(res.assets[0]);
    } catch (e) {
      showToast(tr('Erreur lors de la sélection.'), 'error');
    }
  };

  const handleKycSubmit = async () => {
    if (!kycIdentite || !kycVerso) {
      showToast(tr("Photographiez le recto ET le verso de votre pièce d'identité."), 'warning');
      return;
    }
    if (!kycSelfie) {
      showToast(tr('Prenez le selfie avec le geste demandé.'), 'warning');
      return;
    }
    setKycUploading(true);
    try {
      const data = new FormData();
      data.append('document_identite', toUpload(kycIdentite, 'identite_recto'));
      data.append('document_identite_verso', toUpload(kycVerso, 'identite_verso'));
      data.append('selfie', { uri: kycSelfie, name: 'selfie.jpg', type: 'image/jpeg' });
      if (kycAtelier) data.append('photo_atelier', toUpload(kycAtelier, 'atelier'));
      if (kycCertif) data.append('document_certification', toUpload(kycCertif, 'certification'));
      const res = await api.post('/prestataires/soumettre_kyc/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setKycVerif(res.data?.statut_verification || 'en_cours');
      setShowKyc(false);
      setKycIdentite(null);
      setKycVerso(null);
      setKycSelfie(null);
      setKycAtelier(null);
      setKycCertif(null);
      showToast(tr('Dossier KYC soumis ! En attente de validation (24-48h).'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Impossible de soumettre le dossier. Réessayez.')), 'error');
    } finally {
      setKycUploading(false);
    }
  };

  /* ── Portfolio ──────────────────────────────────────────────────────── */
  const pickPortfolio = async (fromCamera) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Permission requise.'), 'warning');
        return;
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
      if (!res.canceled && res.assets) setPortfolioFiles((prev) => [...prev, ...res.assets]);
    } catch (e) {
      showToast(tr('Erreur lors de la sélection.'), 'error');
    }
  };

  const handlePortfolioAdd = async () => {
    if (!portfolioFiles.length) {
      showToast(tr('Sélectionnez au moins une image.'), 'warning');
      return;
    }
    setPortfolioLoading(true);
    try {
      const data = new FormData();
      portfolioFiles.forEach((f, i) => data.append('uploaded_portfolio', toUpload(f, `portfolio_${i}`)));
      data.append('description', portfolioDesc);
      const res = await api.post('/prestataires/ajouter_portfolio/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setPortfolioItems((prev) => [...prev, ...(res.data?.portfolio || [])]);
      setPortfolioFiles([]);
      setPortfolioDesc('');
      showToast(tr('Images ajoutées au portfolio !'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Erreur lors de l\'ajout.')), 'error');
    } finally {
      setPortfolioLoading(false);
    }
  };

  const handlePortfolioDelete = async (id) => {
    const ok = await showConfirm(tr('Supprimer cette réalisation du portfolio ?'), tr('Supprimer'));
    if (!ok) return;
    try {
      await api.post('/prestataires/supprimer_portfolio/', { portfolio_id: id });
      setPortfolioItems((prev) => prev.filter((i) => i.id !== id));
      showToast(tr('Image supprimée.'), 'info');
    } catch (e) {
      showToast(apiError(e, tr('Erreur lors de la suppression.')), 'error');
    }
  };

  /* ── Données calculées ──────────────────────────────────────────────── */
  const pendingReq = reservations.filter((r) => r.statut === 'en_attente');
  const waitPayReq = reservations.filter((r) => r.statut === 'en_attente_paiement');
  const activeMiss = reservations.filter((r) => ['confirmee', 'en_cours'].includes(r.statut));
  const finishedMiss = reservations.filter((r) => ['terminee', 'annulee', 'refusee', 'en_litige'].includes(r.statut));

  const avgNote = stats?.avg_note;
  const nbNotes = stats?.nb_notes || 0;
  const acceptRate = Number(stats?.acceptance_rate || 0);
  const servicesCount = stats?.services_count || 0;
  const totalRes = stats?.total_reservations || reservations.length;
  const typeAbo = stats?.type_abonnement || 'gratuit';
  const badge = getBadge(servicesCount);
  const points = totalRes * 10 + servicesCount * 5;
  const kyc = KYC_CFG[kycVerif] || KYC_CFG.non_verifie;

  /* ── Sous-rendus ────────────────────────────────────────────────────── */
  const renderMedia = (r) => {
    const { photos, video, audio } = getReservationMedia(r);
    if (!photos.length && !video && !audio) return null;
    return (
      <View style={[styles.mediaBox, { backgroundColor: theme.surface }]}>
        <Text style={{ color: theme.textSub, fontSize: 11, fontWeight: '700', marginBottom: 8 }}>{tr('FICHIERS DU CLIENT')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {photos.map((url, idx) => (
            <TouchableOpacity key={idx} onPress={() => setLightboxMedia({ url, type: 'image' })}>
              <Image source={{ uri: url }} style={styles.thumb} />
            </TouchableOpacity>
          ))}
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
    );
  };

  const SmallBtn = ({ label, icon, color, filled = true, onPress, loadingKey, wide }) => (
    <TouchableOpacity
      style={[
        styles.smallBtn,
        wide && { minWidth: '100%' },
        filled ? { backgroundColor: color } : { backgroundColor: `${color}14`, borderWidth: 1, borderColor: `${color}40` },
      ]}
      onPress={onPress}
      disabled={!!loadingKey && actionLoading === loadingKey}
    >
      {loadingKey && actionLoading === loadingKey ? (
        <ActivityIndicator size="small" color={filled ? '#ffffff' : color} />
      ) : (
        <>
          {!!icon && <Ionicons name={icon} size={14} color={filled ? '#ffffff' : color} />}
          <Text style={{ color: filled ? '#ffffff' : color, fontWeight: '800', fontSize: 12 }}>{tr(label)}</Text>
        </>
      )}
    </TouchableOpacity>
  );

  const CardHeader = ({ r, badgeLabel, badgeColor, right }) => (
    <>
      <View style={styles.bookingTopRow}>
        <View style={[styles.svcBadge, { backgroundColor: `${badgeColor}1f` }]}>
          <Text style={{ color: badgeColor, fontSize: 11, fontWeight: '800' }} numberOfLines={1}>
            {tr(badgeLabel)}
          </Text>
        </View>
        {!!right && <Text style={{ color: theme.textSub, fontSize: 12, fontWeight: '700' }}>{tr(right)}</Text>}
      </View>
      <Text style={[styles.bookingTitle, { color: theme.textMain }]}>{getClientName(r)}</Text>
    </>
  );

  const DemandeCard = ({ r }) => (
    <View style={[styles.bookingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <CardHeader r={r} badgeLabel={r.service?.nom || 'Prestation'} badgeColor="#f59e0b" right={r.date_debut ? fmtShort(r.date_debut) : null} />
      <View style={{ gap: 3, marginTop: 4 }}>
        {!!r.lieu && <Text style={{ color: theme.textMuted, fontSize: 12 }}>{r.lieu}</Text>}
        {!!r.moyen_paiement && <Text style={{ color: theme.textMuted, fontSize: 12 }}>{r.moyen_paiement}</Text>}
        {r.client_se_deplace && (
          <Text style={{ color: '#f59e0b', fontSize: 12, fontWeight: '700' }}>{tr('Le client vient à l\'atelier')}</Text>
        )}
        {!!r.notes && (
          <Text style={[styles.descBox, { backgroundColor: theme.surface, color: theme.textMain }]}>« {r.notes} »</Text>
        )}
      </View>
      {renderMedia(r)}
      <View style={[styles.bookingActionsRow, { borderTopColor: theme.border }]}>
        <SmallBtn label={tr('Refuser')} icon="close" color="#ef4444" filled={false} onPress={() => handleRefuser(r)} loadingKey={`refuse-${r.id}`} />
        <SmallBtn label={tr('Confirmer')} icon="checkmark-circle" color="#10b981" onPress={() => handleConfirmer(r)} loadingKey={`confirm-${r.id}`} />
      </View>
    </View>
  );

  const WaitPayCard = ({ r }) => {
    const hasGps = r.latitude && r.longitude && !r.client_se_deplace;
    return (
      <View style={[styles.bookingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <CardHeader
          r={r}
          badgeLabel={r.service?.nom || 'Prestation'}
          badgeColor="#3b82f6"
          right={r.prix_fixe ? fmtMontant(r.montant) : 'Prix à fixer'}
        />
        <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 4 }}>
          {!r.prix_fixe ? tr('Réservation confirmée. Fixez le prix final pour le client.') : tr('En attente du paiement client…')}
        </Text>
        <View style={[styles.bookingActionsRow, { borderTopColor: theme.border }]}>
          <SmallBtn label={tr('Contacter')} icon="chatbubbles" color="#38bdf8" filled={false} onPress={() => navigation.navigate('Chat', { reservationId: r.id })} />
          {!r.prix_fixe && <SmallBtn label={tr('Fixer le prix')} icon="pricetag" color="#10b981" onPress={() => openQuote(r)} />}
          {hasGps && <SmallBtn label={tr('Intervenir (GPS)')} icon="compass" color="#0284c7" wide onPress={() => handleIntervenir(r)} />}
          {r.prix_fixe && isCash(r.moyen_paiement) && (
            <SmallBtn label={tr('Terminer la mission')} icon="checkmark-circle" color="#10b981" wide onPress={() => handleTerminer(r)} loadingKey={`complete-${r.id}`} />
          )}
        </View>
      </View>
    );
  };

  const ActiveCard = ({ r }) => {
    const isConfirmee = r.statut === 'confirmee';
    const hasGps = r.latitude && r.longitude && !r.client_se_deplace;
    return (
      <View style={[styles.bookingCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <CardHeader
          r={r}
          badgeLabel={isConfirmee ? 'Confirmée' : 'En cours'}
          badgeColor={isConfirmee ? '#38bdf8' : '#a855f7'}
          right={fmtMontant(r.montant)}
        />
        <View style={{ gap: 3, marginTop: 4 }}>
          {!!r.service?.nom && <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr(r.service.nom)}</Text>}
          {!!r.lieu && <Text style={{ color: theme.textMuted, fontSize: 12 }}>{r.lieu}</Text>}
          {r.client_se_deplace && (
            <Text style={{ color: '#f59e0b', fontSize: 12, fontWeight: '700' }}>{tr('Le client vient à l\'atelier')}</Text>
          )}
        </View>
        {renderMedia(r)}
        <View style={[styles.bookingActionsRow, { borderTopColor: theme.border }]}>
          <SmallBtn label={tr('Contacter')} icon="chatbubbles" color="#38bdf8" filled={false} onPress={() => navigation.navigate('Chat', { reservationId: r.id })} />
          {!r.prix_fixe && <SmallBtn label={tr('Fixer Prix')} icon="pricetag" color="#10b981" filled={false} onPress={() => openQuote(r)} />}
          {hasGps && <SmallBtn label={tr('Intervenir')} icon="compass" color="#0284c7" onPress={() => handleIntervenir(r)} />}
          {/* Terminer : réservé au prestataire uniquement pour les paiements en espèces */}
          {isCash(r.moyen_paiement) && (
            <SmallBtn label={tr('Terminer')} icon="checkmark-circle" color="#10b981" onPress={() => handleTerminer(r)} loadingKey={`complete-${r.id}`} />
          )}
        </View>
      </View>
    );
  };

  const ArchiveCard = ({ r }) => {
    const cfg = getStatusCfg(r.statut);
    return (
      <View style={[styles.bookingCard, { backgroundColor: theme.card, borderColor: theme.border, opacity: 0.9 }]}>
        <View style={styles.bookingTopRow}>
          <View style={[styles.svcBadge, { backgroundColor: `${cfg.color}1f`, flexDirection: 'row', gap: 4 }]}>
            <Ionicons name={cfg.icon} size={12} color={cfg.color} />
            <Text style={{ color: cfg.color, fontSize: 11, fontWeight: '800' }}>{tr(cfg.label)}</Text>
          </View>
          <Text style={{ color: theme.textSub, fontSize: 12, fontWeight: '700' }}>{fmtMontant(r.montant)}</Text>
        </View>
        <Text style={[styles.bookingTitle, { color: theme.textMuted }]}>{getClientName(r)}</Text>
        <Text style={{ color: theme.textSub, fontSize: 12 }}>{r.service?.nom || '—'}</Text>
      </View>
    );
  };

  const emptyBox = (icon, text) => (
    <View style={[styles.emptyBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name={icon} size={36} color={theme.textSub} />
      <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 8 }}>{tr(text)}</Text>
    </View>
  );

  /* ── Rendu ──────────────────────────────────────────────────────────── */
  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header title={tr('Tableau de bord')} showBack={false} navigation={navigation} onRefresh={() => loadData({ pull: true })} refCloche={refCloche} />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData({ pull: true })} tintColor={theme.primary} />}
      >
        {/* Salutation + statut d'activité */}
        <View style={[styles.profileStrip, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Text style={[styles.profileTitle, { color: theme.textMain }]}>
              {tr('Bonjour,')} {user?.first_name || user?.username} 
            </Text>
            {typeAbo === 'pro' && (
              <View style={[styles.aboPill, { backgroundColor: '#22c55e' }]}>
                <Text style={styles.aboPillText}>{tr('PRO')}</Text>
              </View>
            )}
            {typeAbo === 'prestige' && (
              <View style={[styles.aboPill, { backgroundColor: '#d97706' }]}>
                <Text style={styles.aboPillText}>{tr('PRESTIGE')}</Text>
              </View>
            )}
          </View>
          <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2, marginBottom: 10 }}>{tr('Espace Prestataire Partner')}</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {STATUT_ACTIVITE.map((s) => {
              const active = statutActivite === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  style={[
                    styles.dispoBtn,
                    { borderColor: active ? s.color : theme.border, backgroundColor: active ? `${s.color}22` : theme.surface },
                  ]}
                  onPress={() => !active && handleStatutActivite(s.id)}
                >
                  <View style={[styles.dispoDot, { backgroundColor: s.color }]} />
                  <Text style={{ color: active ? s.color : theme.textMuted, fontSize: 11, fontWeight: '800' }}>{tr(s.label)}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Portefeuille */}
        <View style={[styles.walletCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.walletHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.walletIconBox, { backgroundColor: theme.surface }]}>
                <Ionicons name="wallet" size={18} color={theme.primary} />
              </View>
              <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '700' }}>{tr('Portefeuille Pro')}</Text>
            </View>
            <View style={[styles.aboTag, { backgroundColor: theme.surface }]}>
              <Text style={[styles.aboTagText, { color: theme.primary }]}>{typeAbo.toUpperCase()}</Text>
            </View>
          </View>
          <View style={styles.walletBalanceRow}>
            <Text style={[styles.balanceAmount, { color: theme.textMain }]}>{solde.toLocaleString('fr-FR')}</Text>
            <Text style={[styles.currencyText, { color: theme.primary }]}>{tr('FCFA')}</Text>
          </View>
          <View style={[styles.walletActionsRow, { borderTopColor: theme.border }]}>
            <TouchableOpacity style={[styles.walletBtn, { backgroundColor: '#10b981' }]} onPress={() => navigation.navigate('MonAbonnement')}>
              <Ionicons name="add-circle" size={16} color="#ffffff" />
              <Text style={styles.walletBtnText}>{tr('Recharger')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.walletBtn, { backgroundColor: '#3b82f6' }]} onPress={() => setShowRetrait(true)}>
              <Ionicons name="arrow-up-circle" size={16} color="#ffffff" />
              <Text style={styles.walletBtnText}>{tr('Retrait')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.walletBtn, { backgroundColor: theme.surface }]} onPress={() => setShowRetraitHist(true)}>
              <Ionicons name="time" size={16} color={theme.textMain} />
              <Text style={[styles.walletBtnText, { color: theme.textMain }]}>{tr('Historique')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* KYC */}
        <View style={[styles.kycBanner, { borderColor: kyc.color, backgroundColor: `${kyc.color}0d` }]}>
          <Ionicons name={kyc.icon} size={24} color={kyc.color} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 13 }}>{tr(kyc.label)}</Text>
            <Text style={{ color: theme.textSub, fontSize: 11, marginTop: 1 }}>{tr('+80% de réservations avec un profil vérifié')}</Text>
          </View>
          {['non_verifie', 'rejete'].includes(kycVerif) && (
            <TouchableOpacity
              style={[styles.kycBtn, { backgroundColor: kycVerif === 'rejete' ? '#dc2626' : '#10b981' }]}
              onPress={() => setShowKyc(true)}
            >
              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>{kycVerif === 'rejete' ? tr('Resoumettre') : tr('Vérifier')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Stats rapides */}
        <View style={styles.statsGrid}>
          {[
            { val: avgNote ? `${Number(avgNote).toFixed(1)} ★` : '—', label: tr('Avis clients ({0})', [nbNotes]), color: '#f59e0b', icon: 'star' },
            { val: `${acceptRate.toFixed(0)}%`, label: tr('Taux d\'acceptation'), color: '#3b82f6', icon: 'trending-up' },
            { val: String(servicesCount), label: tr('Services actifs'), color: '#10b981', icon: 'grid' },
            { val: `${points} pts`, label: tr('Niveau {0}', [badge.level]), color: badge.color, icon: badge.icon },
          ].map((s) => (
            <View key={s.label} style={[styles.singleStatCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={[styles.statIconBox, { backgroundColor: `${s.color}1f` }]}>
                <Ionicons name={s.icon} size={18} color={s.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statValue, { color: theme.textMain }]}>{s.val}</Text>
                <Text style={[styles.statLabelText, { color: theme.textMuted }]} numberOfLines={1}>
                  {tr(s.label)}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* Actions rapides */}
        <View style={styles.quickGrid}>
          {[
            { label: tr('Demandes de devis'), icon: 'pricetags', color: '#0284c7', onPress: () => navigation.navigate('DevisArtisan') },
            { label: tr('Ajouter service'), icon: 'add-circle', color: theme.primary, onPress: () => navigation.navigate('AjouterService') },
            { label: tr('Matériaux'), icon: 'hammer', color: '#d97706', onPress: () => navigation.navigate('Materiaux') },
            { label: tr('Mes services'), icon: 'list', color: '#10b981', onPress: () => navigation.navigate('MesServices') },
            { label: tr('Mon atelier'), icon: 'storefront', color: '#8b5cf6', onPress: () => navigation.navigate('MonAtelier') },
            { label: tr('Mon portfolio'), icon: 'images', color: '#a855f7', onPress: () => setShowPortfolio(true) },
            { label: tr('Toutes mes réservations'), icon: 'calendar', color: '#f59e0b', onPress: () => navigation.navigate('Reservations') },
          ].map((a) => (
            <TouchableOpacity
              key={a.label}
              style={[styles.quickTile, { backgroundColor: theme.card, borderColor: theme.border }]}
              onPress={a.onPress}
            >
              <Ionicons name={a.icon} size={18} color={a.color} />
              <Text style={[styles.quickTileText, { color: theme.textMain }]} numberOfLines={1}>
                {tr(a.label)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Onglets */}
        <View style={[styles.tabsBar, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {[
            { id: 'demandes', label: tr('Demandes ({0})', [pendingReq.length + waitPayReq.length]) },
            { id: 'active', label: tr('En cours ({0})', [activeMiss.length]) },
            { id: 'archive', label: tr('Historique ({0})', [finishedMiss.length]) },
          ].map((t) => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, activeTab === t.id && { backgroundColor: '#10b981' }]}
              onPress={() => setActiveTab(t.id)}
            >
              <Text style={{ color: activeTab === t.id ? '#ffffff' : theme.textMuted, fontWeight: '800', fontSize: 11 }}>{tr(t.label)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <SkeletonList count={3} lines={2} />
        ) : (
          <View style={{ gap: 10 }}>
            {activeTab === 'demandes' &&
              (pendingReq.length === 0 && waitPayReq.length === 0 ? (
                emptyBox('mail-open-outline', 'Aucune demande en attente.')
              ) : (
                <>
                  {pendingReq.length > 0 && (
                    <Text style={[styles.sectionLabel, { color: '#f59e0b' }]}>{tr('NOUVELLES DEMANDES (')}{pendingReq.length})</Text>
                  )}
                  {pendingReq.map((r) => (
                    <DemandeCard key={r.id} r={r} />
                  ))}
                  {waitPayReq.length > 0 && (
                    <Text style={[styles.sectionLabel, { color: '#3b82f6', marginTop: 4 }]}>
                      {tr('EN ATTENTE DE PAIEMENT CLIENT (')}{waitPayReq.length})
                    </Text>
                  )}
                  {waitPayReq.map((r) => (
                    <WaitPayCard key={r.id} r={r} />
                  ))}
                </>
              ))}

            {activeTab === 'active' &&
              (activeMiss.length === 0 ? (
                emptyBox('briefcase-outline', 'Aucune mission active en cours.')
              ) : (
                activeMiss.map((r) => <ActiveCard key={r.id} r={r} />)
              ))}

            {activeTab === 'archive' &&
              (finishedMiss.length === 0 ? (
                emptyBox('folder-outline', "Aucune mission dans l'historique.")
              ) : (
                finishedMiss.map((r) => <ArchiveCard key={r.id} r={r} />)
              ))}
          </View>
        )}
      </ScrollView>

      {/* ── Devis / prix final ── */}
      <Modal visible={!!quoteDemande} transparent animationType="slide" onRequestClose={() => setQuoteDemande(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Proposer un devis')}</Text>
              <TouchableOpacity onPress={() => setQuoteDemande(null)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 14 }}>
              {tr('Pour')} {quoteDemande ? getClientName(quoteDemande) : ''} — {quoteDemande?.service?.nom || tr('service')}
            </Text>
            <Text style={[styles.inputLabel, { color: theme.textMain }]}>{tr('Tarif (FCFA) *')}</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder={tr('Ex: 15000')}
              placeholderTextColor={theme.textSub}
              keyboardType="numeric"
              value={quotePrice}
              onChangeText={setQuotePrice}
            />
            <Text style={[styles.inputLabel, { color: theme.textMain, marginTop: 12 }]}>{tr('Remarques (optionnel)')}</Text>
            <TextInput
              style={[styles.modalArea, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder={tr('Main d\'œuvre, matériaux inclus…')}
              placeholderTextColor={theme.textSub}
              multiline
              value={quoteDetails}
              onChangeText={setQuoteDetails}
            />
            <TouchableOpacity style={[styles.submitBtn, { backgroundColor: '#10b981' }]} onPress={handleSendProposal} disabled={quoteLoading}>
              {quoteLoading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>{tr('Envoyer le devis')}</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Retrait ── */}
      <Modal visible={showRetrait} transparent animationType="slide" onRequestClose={fermerRetrait}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Demander un retrait')}</Text>
              <TouchableOpacity onPress={fermerRetrait}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginBottom: 14 }}>
              {tr('Solde actuel :')} <Text style={{ color: '#10b981', fontWeight: '800' }}>{fmtMontant(solde)}</Text>
            </Text>
            <Text style={[styles.inputLabel, { color: theme.textMain }]}>{tr('Montant (FCFA) *')}</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder={tr('Ex: 5000')}
              placeholderTextColor={theme.textSub}
              keyboardType="numeric"
              value={retraitAmount}
              onChangeText={setRetraitAmount}
            />
            <Text style={[styles.inputLabel, { color: theme.textMain, marginTop: 12 }]}>{tr('Méthode *')}</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[
                { id: 'flooz', label: tr('Flooz') },
                { id: 'tmoney', label: tr('T-Money / Mix') },
              ].map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[
                    styles.moyenBtn,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    retraitMethode === m.id && { borderColor: theme.primary, backgroundColor: 'rgba(2,132,199,0.1)' },
                  ]}
                  onPress={() => setRetraitMethode(m.id)}
                >
                  <Text style={{ fontWeight: '800', color: retraitMethode === m.id ? theme.primary : theme.textMain }}>{tr(m.label)}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.inputLabel, { color: theme.textMain, marginTop: 12 }]}>{tr('Numéro de paiement *')}</Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder={tr('Ex: 97430290')}
              placeholderTextColor={theme.textSub}
              keyboardType="phone-pad"
              value={retraitNumero}
              onChangeText={setRetraitNumero}
              editable={!retraitCodeInfo}
            />
            {!!retraitCodeInfo && (
              <>
                <Text style={[styles.inputLabel, { color: theme.textMain, marginTop: 12 }]}>{tr('Code de confirmation *')}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 6 }}>
                  {tr('Code à 6 chiffres envoyé par')} {{ whatsapp: 'WhatsApp', sms: 'SMS' }[retraitCodeInfo.canal] || tr('email')} {tr('au')} {retraitCodeInfo.destination}.
                </Text>
                <TextInput
                  style={[
                    styles.modalInput,
                    { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain, letterSpacing: 6, textAlign: 'center' },
                  ]}
                  placeholder="••••••"
                  placeholderTextColor={theme.textSub}
                  keyboardType="number-pad"
                  maxLength={6}
                  textContentType="oneTimeCode"
                  autoComplete="sms-otp"
                  value={retraitCode}
                  onChangeText={setRetraitCode}
                  accessibilityLabel={tr('Code de confirmation à 6 chiffres')}
                />
              </>
            )}
            <TouchableOpacity style={[styles.submitBtn, { backgroundColor: '#3b82f6' }]} onPress={handleRetrait} disabled={retraitLoading}>
              {retraitLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitBtnText}>{retraitCodeInfo ? tr('Confirmer le retrait') : tr('Recevoir le code de confirmation')}</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Historique des retraits ── */}
      <Modal visible={showRetraitHist} transparent animationType="slide" onRequestClose={() => setShowRetraitHist(false)}>
        <View style={styles.sheetOverlay}>
          <View style={[styles.sheetCard, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Historique des retraits')}</Text>
              <TouchableOpacity onPress={() => setShowRetraitHist(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 10 }}>
              {retraitHistory.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                  <Ionicons name="wallet-outline" size={32} color={theme.textSub} />
                  <Text style={{ color: theme.textSub, marginTop: 8 }}>{tr('Aucun retrait effectué.')}</Text>
                </View>
              ) : (
                retraitHistory.map((r) => {
                  const ok = r.statut === 'validee';
                  const rej = r.statut === 'rejetee';
                  const c = ok ? '#10b981' : rej ? '#ef4444' : '#f59e0b';
                  return (
                    <View key={r.id} style={[styles.retraitRow, { backgroundColor: theme.surface }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>{fmtMontant(r.montant)}</Text>
                        <Text style={{ color: theme.textSub, fontSize: 11, marginTop: 2 }}>
                          {String(r.methode || '').toUpperCase()} · {r.numero_paiement} · {fmtShort(r.date_demande)}
                        </Text>
                        {!!r.notes_admin && (
                          <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2, fontStyle: 'italic' }}>{r.notes_admin}</Text>
                        )}
                      </View>
                      <View style={[styles.svcBadge, { backgroundColor: `${c}22` }]}>
                        <Text style={{ color: c, fontSize: 11, fontWeight: '800' }}>{ok ? tr('Validée') : rej ? tr('Rejetée') : tr('En attente')}</Text>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── KYC ── */}
      <Modal visible={showKyc} transparent animationType="slide" onRequestClose={() => setShowKyc(false)}>
        <View style={styles.sheetOverlay}>
          <View style={[styles.sheetCard, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Vérification d\'identité (KYC)')}</Text>
              <TouchableOpacity onPress={() => setShowKyc(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 17, marginBottom: 14 }}>
              {tr('Votre dossier sera examiné dans les 24-48h. Vous recevrez une notification dès la validation.')}
            </Text>
            <ScrollView style={{ maxHeight: 520 }} keyboardShouldPersistTaps="handled">
            {[
              { label: tr("Pièce d'identité — RECTO *"), value: kycIdentite, setter: setKycIdentite, color: '#3b82f6' },
              { label: tr("Pièce d'identité — VERSO *"), value: kycVerso, setter: setKycVerso, color: '#3b82f6' },
              { label: tr('Diplôme / Attestation (optionnel)'), value: kycCertif, setter: setKycCertif, color: '#10b981' },
              { label: tr('Photo de votre atelier ou de vos outils (optionnel)'), value: kycAtelier, setter: setKycAtelier, color: '#8b5cf6' },
            ].map((doc) => (
              <View key={doc.label} style={{ marginBottom: 14 }}>
                <Text style={[styles.inputLabel, { color: theme.textMain }]}>{tr(doc.label)}</Text>
                {doc.value && (
                  <View style={[styles.docPreview, { backgroundColor: theme.surface }]}>
                    <Image source={{ uri: doc.value.uri }} style={{ width: 44, height: 44, borderRadius: 8 }} />
                    <Text style={{ color: theme.textMain, fontSize: 12, flex: 1 }} numberOfLines={1}>
                      {doc.value.fileName || tr('Document sélectionné')}
                    </Text>
                    <TouchableOpacity onPress={() => doc.setter(null)}>
                      <Ionicons name="close-circle" size={20} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={[styles.pickBtn, { borderColor: `${doc.color}66`, backgroundColor: theme.surface }]}
                    onPress={() => pickDocument(doc.setter, false)}
                  >
                    <Ionicons name="images" size={20} color={doc.color} />
                    <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>{tr('Galerie')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pickBtn, { borderColor: `${doc.color}66`, backgroundColor: theme.surface }]}
                    onPress={() => pickDocument(doc.setter, true)}
                  >
                    <Ionicons name="camera" size={20} color={doc.color} />
                    <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>{tr('Appareil photo')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
            <SelfieVerification uri={kycSelfie} onChange={setKycSelfie} />
            <TouchableOpacity style={[styles.submitBtn, { backgroundColor: '#10b981', marginTop: 12 }]} onPress={handleKycSubmit} disabled={kycUploading}>
              {kycUploading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>{tr('Soumettre le dossier')}</Text>}
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Portfolio ── */}
      <Modal visible={showPortfolio} transparent animationType="slide" onRequestClose={() => setShowPortfolio(false)}>
        <View style={styles.sheetOverlay}>
          <View style={[styles.sheetCard, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Mon Portfolio de Réalisations')}</Text>
              <TouchableOpacity onPress={() => setShowPortfolio(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              <View style={[styles.mediaBox, { backgroundColor: theme.surface, marginTop: 0 }]}>
                <Text style={{ color: theme.textMuted, fontSize: 12, fontWeight: '700', marginBottom: 10 }}>{tr('Ajouter des réalisations')}</Text>
                {portfolioFiles.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    {portfolioFiles.map((f, idx) => (
                      <View key={idx}>
                        <Image source={{ uri: f.uri }} style={[styles.thumb, { borderWidth: 2, borderColor: '#a855f7' }]} />
                        <TouchableOpacity
                          style={styles.removeThumb}
                          onPress={() => setPortfolioFiles((prev) => prev.filter((_, i) => i !== idx))}
                        >
                          <Ionicons name="close" size={12} color="#ffffff" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity style={[styles.pickBtn, { borderColor: 'rgba(168,85,247,0.4)', backgroundColor: theme.card }]} onPress={() => pickPortfolio(false)}>
                    <Ionicons name="images" size={20} color="#a855f7" />
                    <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>{tr('Galerie')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.pickBtn, { borderColor: 'rgba(168,85,247,0.4)', backgroundColor: theme.card }]} onPress={() => pickPortfolio(true)}>
                    <Ionicons name="camera" size={20} color="#a855f7" />
                    <Text style={{ color: theme.textMuted, fontSize: 11, fontWeight: '700' }}>{tr('Appareil')}</Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={[styles.modalInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain, marginTop: 10 }]}
                  placeholder={tr('Description (ex: Pose de carrelage salon)')}
                  placeholderTextColor={theme.textSub}
                  value={portfolioDesc}
                  onChangeText={setPortfolioDesc}
                />
                <Text style={{ color: portfolioFiles.length ? '#a855f7' : theme.textSub, fontSize: 11, fontWeight: '700', marginTop: 8 }}>
                  {portfolioFiles.length} {tr('image(s) sélectionnée(s)')}
                </Text>
                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: portfolioFiles.length ? '#7c3aed' : theme.border, marginTop: 10 }]}
                  onPress={handlePortfolioAdd}
                  disabled={portfolioLoading || !portfolioFiles.length}
                >
                  {portfolioLoading ? <ActivityIndicator color="#ffffff" /> : <Text style={styles.submitBtnText}>{tr('Ajouter au portfolio')}</Text>}
                </TouchableOpacity>
              </View>

              {portfolioItems.length === 0 ? (
                <View style={{ alignItems: 'center', padding: 24 }}>
                  <Ionicons name="camera-outline" size={30} color={theme.textSub} />
                  <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 6 }}>{tr('Portfolio vide. Ajoutez vos premières réalisations !')}</Text>
                </View>
              ) : (
                <View style={styles.portfolioGrid}>
                  {portfolioItems.map((item) => (
                    <View key={item.id} style={styles.portfolioItem}>
                      <TouchableOpacity
                        style={{ flex: 1 }}
                        onPress={() => setLightboxMedia({ url: getMediaUrl(item.image_url || item.image), type: 'image' })}
                      >
                        <Image source={{ uri: getMediaUrl(item.image_url || item.image) }} style={{ width: '100%', height: '100%' }} />
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deletePortfolio} onPress={() => handlePortfolioDelete(item.id)}>
                        <Ionicons name="trash" size={12} color="#ffffff" />
                      </TouchableOpacity>
                      {!!item.description && (
                        <Text style={styles.portfolioCaption} numberOfLines={1}>
                          {item.description}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <GPSNavigationModal destination={gpsDestination} onClose={() => setGpsDestination(null)} />
      <MediaLightbox media={lightboxMedia} onClose={() => setLightboxMedia(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  profileStrip: { padding: 14, borderRadius: 16, borderWidth: 1, marginBottom: 14 },
  profileTitle: { fontSize: 16, fontWeight: '800' },
  aboPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  aboPillText: { color: '#ffffff', fontSize: 10, fontWeight: '800' },
  dispoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    gap: 5,
  },
  dispoDot: { width: 8, height: 8, borderRadius: 4 },
  walletCard: { borderRadius: 20, borderWidth: 1, padding: 16, marginBottom: 14 },
  walletHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  walletIconBox: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  aboTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  aboTagText: { fontSize: 10, fontWeight: '800' },
  walletBalanceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginVertical: 12 },
  balanceAmount: { fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  currencyText: { fontSize: 15, fontWeight: '800' },
  walletActionsRow: { flexDirection: 'row', gap: 8, borderTopWidth: 1, paddingTop: 12 },
  walletBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    gap: 6,
  },
  walletBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '700' },
  kycBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  kycBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  singleStatCard: {
    width: '48.8%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  statIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 16, fontWeight: '900' },
  statLabelText: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  quickTile: {
    flexGrow: 1,
    minWidth: '30%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  quickTileText: { fontSize: 11, fontWeight: '700' },
  tabsBar: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4, marginBottom: 14 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  emptyBox: { borderRadius: 16, borderWidth: 1, padding: 28, alignItems: 'center' },
  bookingCard: { borderRadius: 16, borderWidth: 1, padding: 14 },
  bookingTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  svcBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, maxWidth: '65%', alignItems: 'center' },
  bookingTitle: { fontSize: 15, fontWeight: '800', marginTop: 6 },
  descBox: { padding: 10, borderRadius: 10, fontSize: 12, marginTop: 6, fontStyle: 'italic' },
  mediaBox: { borderRadius: 12, padding: 12, marginTop: 10, marginBottom: 14 },
  thumb: { width: 56, height: 56, borderRadius: 8 },
  thumbIcon: { alignItems: 'center', justifyContent: 'center' },
  bookingActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
  smallBtn: {
    flexGrow: 1,
    minWidth: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', padding: 20 },
  modalCard: { borderRadius: 22, borderWidth: 1, padding: 20 },
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  sheetCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 20, maxHeight: '88%' },
  modalHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  modalTitle: { fontSize: 17, fontWeight: '800', flex: 1 },
  inputLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  modalInput: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, height: 44, fontSize: 14 },
  modalArea: { borderWidth: 1.5, borderRadius: 12, padding: 12, fontSize: 13, height: 80, textAlignVertical: 'top' },
  moyenBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
  submitBtn: { paddingVertical: 13, borderRadius: 12, alignItems: 'center', marginTop: 18 },
  submitBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  retraitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14 },
  docPreview: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12, marginBottom: 8 },
  pickBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
  },
  removeThumb: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portfolioGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  portfolioItem: { width: '31.5%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden' },
  deletePortfolio: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(239,68,68,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portfolioCaption: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    color: '#ffffff',
    fontSize: 10,
    paddingHorizontal: 5,
    paddingVertical: 3,
  },
});
