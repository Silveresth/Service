import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  Switch,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { emit } from '../../utils/events';
import { telechargerReleve } from '../../services/releve';
import { useLangue, LANGUES, tr } from '../../i18n';
import { useVisite } from '../../components/Visite';
import { capaciteBiometrique, compteBiometrique, activerBiometrie, desactiverBiometrie } from '../../services/biometrie';
import { getMediaUrl, extractList, apiError } from '../../utils/reservation';
import BoutonMaPosition from '../../components/BoutonMaPosition';

// Accès aux modules Devis, Matériaux et Courses depuis le profil
const MA_BOUTIQUE = { route: 'MaBoutique', icone: 'storefront', titre: 'Ma quincaillerie', sous: 'Publier mes prix, recevoir des commandes', couleur: '#d97706', fond: 'rgba(245, 158, 11, 0.15)' };
const LIVREUR = { route: 'EspaceLivreur', icone: 'bicycle', titre: 'Espace livreur', sous: 'Faire des courses avec ma moto', couleur: '#10b981', fond: 'rgba(16, 185, 129, 0.15)' };
const ACTIVITES_CLIENT = [
  { route: 'MesDevis', icone: 'camera', titre: 'Mes devis', sous: 'Les prix reçus pour mes photos', couleur: '#0284c7', fond: 'rgba(2, 132, 199, 0.15)' },
  { route: 'Commandes', icone: 'receipt', titre: 'Mes commandes de matériaux', sous: 'Suivi et codes de retrait', couleur: '#8b5cf6', fond: 'rgba(139, 92, 246, 0.15)' },
  { route: 'MesCourses', icone: 'navigate', titre: 'Mes courses', sous: 'Objets récupérés par un zémidjan', couleur: '#10b981', fond: 'rgba(16, 185, 129, 0.15)' },
  MA_BOUTIQUE,
  LIVREUR,
];
const ACTIVITES_PRESTATAIRE = [
  { route: 'DevisArtisan', icone: 'pricetags', titre: 'Demandes de devis', sous: 'Proposer mon prix aux clients proches', couleur: '#0284c7', fond: 'rgba(2, 132, 199, 0.15)' },
  { route: 'Materiaux', icone: 'hammer', titre: 'Acheter des matériaux', sous: 'Prix des quincailleries proches', couleur: '#d97706', fond: 'rgba(245, 158, 11, 0.15)' },
  { route: 'Commandes', icone: 'receipt', titre: 'Mes commandes de matériaux', sous: 'Suivi et codes de retrait', couleur: '#8b5cf6', fond: 'rgba(139, 92, 246, 0.15)' },
  { route: 'NouvelleCourse', icone: 'navigate', titre: 'Faire récupérer une pièce', sous: 'Un zémidjan va chez le fournisseur', couleur: '#10b981', fond: 'rgba(16, 185, 129, 0.15)' },
  MA_BOUTIQUE,
  LIVREUR,
];

export default function CompteScreen({ navigation }) {
  const { theme, themeId, setTheme, themes } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, logout, updateUser } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const isPrestataire = user?.type_compte === 'prestataire' || user?.is_prestataire;

  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    telephone: user?.telephone || '',
    adresse: user?.adresse || '',
  });
  const [saving, setSaving] = useState(false);

  // Favorites Modal
  const [showFavorites, setShowFavorites] = useState(false);
  const [favoritesList, setFavoritesList] = useState([]);
  const [loadingFavs, setLoadingFavs] = useState(false);

  // Themes Modal
  const [showThemeModal, setShowThemeModal] = useState(false);

  // Legal Modal
  const [showLegalModal, setShowLegalModal] = useState(false);

  // Avis, transactions, fidélité, photo
  const [showReviews, setShowReviews] = useState(false);
  const [reviewsList, setReviewsList] = useState([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [showTransactions, setShowTransactions] = useState(false);
  const [transactionsList, setTransactionsList] = useState([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [fidelite, setFidelite] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [downloadingReleve, setDownloadingReleve] = useState(false);
  const { t, langue, setLangue } = useLangue();
  const visite = useVisite();
  const [showLangues, setShowLangues] = useState(false);

  // Connexion biométrique (réglage propre à ce téléphone)
  const [bioCapacite, setBioCapacite] = useState(null);
  const [bioActive, setBioActive] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [capacite, compte] = await Promise.all([capaciteBiometrique(), compteBiometrique()]);
      setBioCapacite(capacite);
      setBioActive(!!compte && compte.id === user?.id);
    })();
  }, [user?.id]);

  const basculerBiometrie = async (activer) => {
    setBioBusy(true);
    try {
      if (activer) {
        const res = await activerBiometrie(user);
        if (res.ok) {
          setBioActive(true);
          showToast(tr('Connexion par {0} activée.', [tr(bioCapacite.libelle)]), 'success');
        }
      } else {
        await desactiverBiometrie();
        setBioActive(false);
        showToast(tr('Connexion biométrique désactivée.'), 'info');
      }
    } catch (e) {
      showToast(apiError(e, tr('Impossible de modifier ce réglage.')), 'error');
    } finally {
      setBioBusy(false);
    }
  };
  const [phoneModal, setPhoneModal] = useState(null); // { destination } une fois le code envoyé
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);

  const handleReleve = async () => {
    setDownloadingReleve(true);
    try {
      await telechargerReleve();
    } catch (e) {
      showToast(e?.message || tr('Impossible de télécharger le relevé.'), 'error');
    } finally {
      setDownloadingReleve(false);
    }
  };

  // Vérification du numéro de téléphone par code SMS
  const envoyerCodeTelephone = async () => {
    setPhoneBusy(true);
    try {
      const res = await api.post('/comptes/envoyer-code/', { objet: 'telephone' });
      setPhoneCode('');
      setPhoneModal(res.data);
    } catch (e) {
      showToast(apiError(e, tr('Impossible d\'envoyer le code.')), 'error');
    } finally {
      setPhoneBusy(false);
    }
  };

  const validerCodeTelephone = async () => {
    if (!/^\d{6}$/.test(phoneCode.trim())) {
      showToast(tr('Saisissez le code à 6 chiffres reçu.'), 'warning');
      return;
    }
    setPhoneBusy(true);
    try {
      await api.post('/comptes/verifier-telephone/', { code: phoneCode.trim() });
      updateUser({ telephone_verifie: true });
      setPhoneModal(null);
      showToast(tr('Numéro de téléphone vérifié.'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Code incorrect.')), 'error');
    } finally {
      setPhoneBusy(false);
    }
  };

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        telephone: user.telephone || '',
        adresse: user.adresse || '',
      });
      // Points fidélité (clients)
      if (user.type_compte === 'client') {
        api
          .get('/fidelite/mes-points/')
          .then((res) => setFidelite(res.data))
          .catch(() => setFidelite(null));
      } else {
        setFidelite(null);
      }
    }
  }, [user]);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      // /auth/me/ est en lecture seule : la mise à jour passe par /comptes/me/
      const res = await api.patch('/comptes/me/', form);
      updateUser(res.data);
      showToast(tr('Votre profil a été mis à jour.'), 'success');
      setEditMode(false);
    } catch (err) {
      showToast(apiError(err, tr('Erreur lors de la mise à jour.')), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchRole = async () => {
    const nextRole = isPrestataire ? 'client' : 'prestataire';
    const ok = await showConfirm(
      tr('Voulez-vous basculer votre profil en mode {0} ?', [nextRole === 'prestataire' ? 'Artisan / Prestataire' : 'Client']),
      tr('Changement de rôle')
    );
    if (!ok) return;

    try {
      const res = await api.patch('/comptes/me/', { type_compte: nextRole });
      updateUser(res.data);
      // Les écrans montés vident leurs données de l'ancien rôle
      emit('role_switched', { newRole: nextRole });
      showToast(
        tr('Basculement réussi en mode {0}', [nextRole === 'prestataire' ? 'Prestataire Partner' : 'Client Particulier']),
        'success'
      );
      // Les onglets changent avec le rôle et s'ouvrent sur Dashboard / Accueil
      navigation.navigate('MainTabs');
    } catch (err) {
      showToast(tr('Impossible de changer de mode.'), 'error');
    }
  };

  const handlePhotoUpload = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Permission d\'accès aux photos requise.'), 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploadingPhoto(true);
      const formData = new FormData();
      formData.append('photo_profil', {
        uri: asset.uri,
        name: asset.fileName || `profil_${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
      const upd = await api.patch('/comptes/me/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(upd.data);
      showToast(tr('Votre photo de profil a été changée avec succès.'), 'success');
    } catch (e) {
      showToast(tr('Impossible de mettre à jour la photo.'), 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openReviews = async () => {
    setShowReviews(true);
    setLoadingReviews(true);
    try {
      const res = await api.get('/evaluations/mes_evaluations/');
      setReviewsList(extractList(res.data));
    } catch (e) {
      setReviewsList([]);
    } finally {
      setLoadingReviews(false);
    }
  };

  const openTransactions = async () => {
    setShowTransactions(true);
    setLoadingTransactions(true);
    try {
      const res = await api.get('/paiements/');
      setTransactionsList(extractList(res.data));
    } catch (e) {
      setTransactionsList([]);
    } finally {
      setLoadingTransactions(false);
    }
  };

  const removeFavorite = async (prestataireId) => {
    try {
      await api.post('/favoris/toggle/', { prestataire: prestataireId });
      setFavoritesList((prev) => prev.filter((f) => f.prestataire !== prestataireId));
      showToast(tr('Artisan retiré des favoris.'), 'info');
    } catch (e) {
      showToast(tr('Impossible de retirer ce favori.'), 'error');
    }
  };

  const handleLogout = async () => {
    const ok = await showConfirm(
      tr('Voulez-vous vraiment vous déconnecter de votre compte ?'),
      tr('Déconnexion')
    );
    if (!ok) return;

    await logout();
    navigation.replace('Login');
  };

  const openFavorites = async () => {
    setShowFavorites(true);
    setLoadingFavs(true);
    try {
      const res = await api.get('/favoris/');
      setFavoritesList(extractList(res.data));
    } catch (e) {
      setFavoritesList([]);
    } finally {
      setLoadingFavs(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={tr('Mon Compte')}
        showBack={false}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <TouchableOpacity style={styles.avatarWrap} onPress={user ? handlePhotoUpload : undefined} disabled={!user || uploadingPhoto}>
            {uploadingPhoto ? (
              <ActivityIndicator color="#ffffff" />
            ) : user?.photo_profil ? (
              <Image source={{ uri: getMediaUrl(user.photo_profil) }} style={{ width: '100%', height: '100%', borderRadius: 999 }} />
            ) : (
              <Ionicons name="person" size={32} color="#ffffff" />
            )}
            {!!user && (
              <View style={styles.avatarEditBadge}>
                <Ionicons name="camera" size={11} color="#ffffff" />
              </View>
            )}
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.textMain }]}>
              {user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username : tr('Visiteur')}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
              {user?.email || tr('Non connecté')}
            </Text>

            <View style={[styles.roleBadge, { backgroundColor: isPrestataire ? 'rgba(56, 189, 248, 0.15)' : 'rgba(16, 185, 129, 0.15)' }]}>
              <Text style={{ color: isPrestataire ? '#38bdf8' : '#10b981', fontSize: 11, fontWeight: '800' }}>
                {isPrestataire ? tr('ARTISAN PRESTATAIRE') : tr('CLIENT PARTICULIER')}
              </Text>
            </View>
          </View>
        </View>

        {/* Guest prompt if not logged in */}
        {!user && (
          <TouchableOpacity
            style={styles.loginBanner}
            onPress={() => navigation.navigate('Login')}
          >
            <LinearGradient colors={['#0284c7', '#4f46e5']} style={styles.loginBannerGrad}>
              <Ionicons name="log-in-outline" size={20} color="#ffffff" />
              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                {tr('Se connecter ou s\'inscrire')}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Fidélité (clients uniquement) */}
        {user && !isPrestataire && fidelite?.disponible && (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}
            onPress={() => navigation.navigate('Fidelite')}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>{tr('Programme fidélité')}</Text>
              <Text style={{ color: fidelite.niveau_color || '#d97706', fontWeight: '800', fontSize: 13 }}>
                {tr(fidelite.niveau_label)}
              </Text>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 6 }}>
              {tr('{0} points disponibles', [fidelite.points])}
              {fidelite.recompenses?.some((r) => r.disponible) ? tr(' · une récompense vous attend !') : ''}
            </Text>
            <View style={[styles.progressTrack, { backgroundColor: theme.surface }]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${fidelite.progress_pct || 0}%`, backgroundColor: fidelite.niveau_color || '#10b981' },
                ]}
              />
            </View>
            <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 13, marginTop: 8 }}>{tr('Voir mes récompenses')} →</Text>
          </TouchableOpacity>
        )}

        {/* Role switcher button */}
        {user && (
          <TouchableOpacity
            style={[styles.switchRoleCard, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={handleSwitchRole}
          >
            <View style={[styles.switchIcon, { backgroundColor: 'rgba(2, 132, 199, 0.15)' }]}>
              <Ionicons name="swap-horizontal" size={20} color="#38bdf8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>
                {isPrestataire ? tr('Basculer en mode Client') : tr('Basculer en mode Artisan')}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                {isPrestataire ? tr('Commander des prestations') : tr('Gérer mes devis et services')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>
        )}

        {/* Profile Info & Edit form */}
        {user && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>{tr('Informations personnelles')}</Text>
              <TouchableOpacity onPress={() => setEditMode(!editMode)}>
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                  {editMode ? tr('Annuler') : tr('Modifier')}
                </Text>
              </TouchableOpacity>
            </View>

            {editMode ? (
              <View style={{ gap: 10, marginTop: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('Prénom')}</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.first_name}
                    onChangeText={(val) => setForm((f) => ({ ...f, first_name: val }))}
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('Nom')}</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.last_name}
                    onChangeText={(val) => setForm((f) => ({ ...f, last_name: val }))}
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('Email')}</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.email}
                    onChangeText={(val) => setForm((f) => ({ ...f, email: val }))}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('Téléphone')}</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.telephone}
                    onChangeText={(val) => setForm((f) => ({ ...f, telephone: val }))}
                    keyboardType="phone-pad"
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>{tr('Adresse / Quartier')}</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.adresse}
                    onChangeText={(val) => setForm((f) => ({ ...f, adresse: val }))}
                  />
                  <BoutonMaPosition onPosition={(pos) => setForm((f) => ({ ...f, adresse: pos.adresse || pos.ville || f.adresse }))} />
                </View>

                <TouchableOpacity
                  style={styles.saveBtn}
                  onPress={handleSaveProfile}
                  disabled={saving}
                >
                  <LinearGradient colors={['#10b981', '#059669']} style={styles.btnGradient}>
                    {saving ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={{ color: '#ffffff', fontWeight: '800' }}>{tr('Enregistrer')}</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 12 }}>
                <View style={styles.infoRow}>
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Téléphone')}</Text>
                  <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>
                    {user.telephone || tr('Non renseigné')}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Ville / Quartier')}</Text>
                  <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>
                    {user.adresse || tr('Lomé, Togo')}
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Devis, matériaux, courses */}
        {user && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}>
            {(isPrestataire ? ACTIVITES_PRESTATAIRE : ACTIVITES_CLIENT).map((a) => (
              <TouchableOpacity key={a.route} style={styles.menuRow} onPress={() => navigation.navigate(a.route)} accessibilityRole="button">
                <View style={[styles.menuIcon, { backgroundColor: a.fond }]}>
                  <Ionicons name={a.icone} size={18} color={a.couleur} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr(a.titre)}</Text>
                  <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr(a.sous)}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Shortcuts & Settings Menu */}
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}>
          {/* Theme selector trigger */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setShowThemeModal(true)}
          >
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
              <Ionicons name="color-palette" size={18} color="#a855f7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Thème & Apparence')}</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                {tr('Actuel :')} {themes[themeId]?.label || tr('Sombre')}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>

          {/* Langue */}
          <TouchableOpacity style={styles.menuRow} onPress={() => setShowLangues(true)} accessibilityRole="button">
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="language" size={18} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{t('langue.titre')}</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                {LANGUES.find((l) => l.code === langue)?.nom}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>

          {/* Revoir le guide de découverte */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => {
              visite.relancer(isPrestataire ? 'prestataire' : 'client');
              navigation.navigate('MainTabs', { screen: isPrestataire ? 'DashboardTab' : 'HomeTab' });
            }}
            accessibilityRole="button"
          >
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(2, 132, 199, 0.15)' }]}>
              <Ionicons name="compass-outline" size={18} color="#0284c7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{t('guide.revoir')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>

          {/* Favorites */}
          {user && (
            <TouchableOpacity style={styles.menuRow} onPress={openFavorites}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}>
                <Ionicons name="heart" size={18} color="#ef4444" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Mes Favoris')}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Artisans enregistrés')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}

          {/* Avis */}
          {user && (
            <TouchableOpacity style={styles.menuRow} onPress={openReviews}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                <Ionicons name="star" size={18} color="#f59e0b" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>
                  {isPrestataire ? tr('Avis reçus') : tr('Mes avis')}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Évaluations des prestations')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}

          {/* Transactions */}
          {user && (
            <TouchableOpacity style={styles.menuRow} onPress={openTransactions}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
                <Ionicons name="receipt" size={18} color="#10b981" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Mes transactions')}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Historique des paiements')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}

          {/* Abonnement */}
          {user && (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() =>
                navigation.navigate(isPrestataire ? 'MonAbonnement' : 'AbonnementClient')
              }
            >
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                <Ionicons name="diamond" size={18} color="#f59e0b" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Mon Abonnement')}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Gérer mes avantages')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}

          {/* Notifications screen shortcut */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Notifications')}
          >
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
              <Ionicons name="notifications" size={18} color="#38bdf8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Notifications')}</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Alertes et messages récents')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>

          {/* Connexion par empreinte digitale (au choix) */}
          {user && bioCapacite?.disponible && (
            <View style={styles.menuRow}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(2, 132, 199, 0.15)' }]}>
                <Ionicons name={bioCapacite.icone} size={18} color="#0284c7" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>
                  {tr('Connexion par')} {tr(bioCapacite.libelle)}
                </Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  {bioActive ? tr('Activée sur ce téléphone') : tr('Se connecter sans mot de passe')}
                </Text>
              </View>
              {bioBusy ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <Switch
                  value={bioActive}
                  onValueChange={basculerBiometrie}
                  trackColor={{ false: theme.border, true: theme.primary }}
                  thumbColor="#ffffff"
                  accessibilityLabel={tr('Connexion par {0}', [tr(bioCapacite.libelle)])}
                />
              )}
            </View>
          )}

          {/* Vérification du numéro de téléphone (code SMS) */}
          {user && !user.telephone_verifie && !!user.telephone && (
            <TouchableOpacity style={styles.menuRow} onPress={envoyerCodeTelephone} disabled={phoneBusy}>
              <View style={[styles.menuIcon, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                {phoneBusy && !phoneModal ? (
                  <ActivityIndicator size="small" color="#f59e0b" />
                ) : (
                  <Ionicons name="shield-checkmark-outline" size={18} color="#f59e0b" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Vérifier mon numéro')}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Recevez un code sur WhatsApp au')} {user.telephone}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}

          {/* Legal & CGU shortcut */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setShowLegalModal(true)}
          >
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="shield-checkmark" size={18} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>{tr('Informations Légales & CGU')}</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Confidentialité, mentions & conformité')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>
        </View>

        {/* Logout Button */}
        {user && (
          <TouchableOpacity
            style={[styles.logoutBtn, { borderColor: 'rgba(239, 68, 68, 0.3)', marginTop: 20 }]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={20} color="#ef4444" />
            <Text style={{ color: '#ef4444', fontWeight: '800', fontSize: 15 }}>{tr('Se déconnecter')}</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Theme Picker Modal */}
      <Modal visible={showThemeModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Choisir un thème')}</Text>
              <TouchableOpacity onPress={() => setShowThemeModal(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 8, marginTop: 10 }}>
              {Object.values(themes).map((t) => {
                const isActive = themeId === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    style={[
                      styles.themeOption,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      isActive && { borderColor: theme.primary, borderWidth: 2 },
                    ]}
                    onPress={() => {
                      setTheme(t.id);
                      setShowThemeModal(false);
                    }}
                  >
                    <View style={[styles.themeSwatch, { backgroundColor: t.bg, borderColor: t.border }]}>
                      <View style={[styles.themeSwatchDot, { backgroundColor: t.primary }]} />
                    </View>
                    <Text style={[styles.themeLabel, { color: theme.textMain }]}>{tr(t.label)}</Text>
                    {isActive && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* Favorites Modal */}
      <Modal visible={showFavorites} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Mes Favoris')}</Text>
              <TouchableOpacity onPress={() => setShowFavorites(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            {loadingFavs ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 30 }} />
            ) : favoritesList.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <Ionicons name="heart-outline" size={36} color={theme.textSub} style={{ marginBottom: 8 }} />
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Aucun artisan favori')}</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 300, marginTop: 10 }}>
                {favoritesList.map((fav) => {
                  const p = fav.prestataire_details || {};
                  const name = `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan favori';
                  return (
                    <View key={fav.id} style={[styles.favRow, { borderBottomColor: theme.border }]}>
                      {p.photo_url ? (
                        <Image source={{ uri: getMediaUrl(p.photo_url) }} style={{ width: 32, height: 32, borderRadius: 16 }} />
                      ) : (
                        <Ionicons name="person-circle" size={32} color={theme.primary} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.textMain, fontWeight: '700' }}>{tr(name)}</Text>
                        {!!p.specialite && <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr(p.specialite)}</Text>}
                      </View>
                      <TouchableOpacity onPress={() => removeFavorite(fav.prestataire)}>
                        <Ionicons name="heart-dislike" size={20} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Reviews Modal */}
      <Modal visible={showReviews} transparent animationType="slide" onRequestClose={() => setShowReviews(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{isPrestataire ? tr('Avis reçus') : tr('Mes avis')}</Text>
              <TouchableOpacity onPress={() => setShowReviews(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            {loadingReviews ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 30 }} />
            ) : reviewsList.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <Ionicons name="star-outline" size={36} color={theme.textSub} style={{ marginBottom: 8 }} />
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Aucune évaluation pour le moment')}</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 380, marginTop: 10 }}>
                {reviewsList.map((rev) => (
                  <View key={rev.id} style={[styles.favRow, { borderBottomColor: theme.border, alignItems: 'flex-start' }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.textMain, fontWeight: '700' }}>
                        {rev.service_nom || tr('Prestation')} — {isPrestataire ? rev.client : rev.prestataire}
                      </Text>
                      <Text style={{ color: '#f59e0b', marginTop: 2 }}>
                        {'★'.repeat(rev.note || 0)}
                        {'☆'.repeat(Math.max(0, 5 - (rev.note || 0)))}
                      </Text>
                      {!!rev.commentaire && (
                        <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 4 }}>{rev.commentaire}</Text>
                      )}
                      <Text style={{ color: theme.textSub, fontSize: 11, marginTop: 4 }}>
                        {rev.date_eval ? new Date(rev.date_eval).toLocaleDateString('fr-FR') : ''}
                      </Text>
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Choix de la langue */}
      <Modal visible={showLangues} transparent animationType="fade" onRequestClose={() => setShowLangues(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{t('langue.choisir')}</Text>
              <TouchableOpacity onPress={() => setShowLangues(false)} accessibilityLabel={tr('Fermer')}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            {LANGUES.map((l) => {
              const actif = l.code === langue;
              return (
                <TouchableOpacity
                  key={l.code}
                  style={[
                    styles.themeOption,
                    { backgroundColor: theme.surface, borderColor: actif ? theme.primary : theme.border, borderWidth: actif ? 2 : 1 },
                  ]}
                  onPress={() => {
                    setLangue(l.code);
                    setShowLangues(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: actif }}
                >
                  <Text style={[styles.themeLabel, { color: theme.textMain }]}>{tr(l.nom)}</Text>
                  {actif && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
                </TouchableOpacity>
              );
            })}
            {LANGUES.some((l) => l.automatique) && (
              <Text style={{ color: theme.textSub, fontSize: 11, marginTop: 10, lineHeight: 16 }}>
                {tr('Éwé, kabiyè :')} {t('langue.traduction_auto')}
              </Text>
            )}
          </View>
        </View>
      </Modal>

      {/* Vérification du téléphone */}
      <Modal visible={!!phoneModal} transparent animationType="fade" onRequestClose={() => setPhoneModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Vérifier mon numéro')}</Text>
              <TouchableOpacity onPress={() => setPhoneModal(null)} accessibilityLabel={tr('Fermer')}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginVertical: 10 }}>
              {tr('Saisissez le code à 6 chiffres envoyé par')} {phoneModal?.canal === 'whatsapp' ? tr('WhatsApp') : tr('SMS')} {tr('au')}{' '}
              {phoneModal?.destination}.
            </Text>
            <TextInput
              style={[styles.otpInput, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder="••••••"
              placeholderTextColor={theme.textSub}
              keyboardType="number-pad"
              maxLength={6}
              textContentType="oneTimeCode"
              autoComplete="sms-otp"
              value={phoneCode}
              onChangeText={setPhoneCode}
              accessibilityLabel={tr('Code de vérification à 6 chiffres')}
            />
            <TouchableOpacity
              style={[styles.releveBtn, { backgroundColor: theme.primary, borderColor: theme.primary, marginTop: 14 }]}
              onPress={validerCodeTelephone}
              disabled={phoneBusy}
            >
              {phoneBusy ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={{ color: '#ffffff', fontWeight: '800' }}>{tr('Valider')}</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={envoyerCodeTelephone} disabled={phoneBusy} style={{ alignItems: 'center', marginTop: 12 }}>
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{tr('Renvoyer le code')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Transactions Modal */}
      <Modal visible={showTransactions} transparent animationType="slide" onRequestClose={() => setShowTransactions(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Mes transactions')}</Text>
              <TouchableOpacity onPress={() => setShowTransactions(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={[styles.releveBtn, { borderColor: theme.border, backgroundColor: theme.surface }]}
              onPress={handleReleve}
              disabled={downloadingReleve}
              accessibilityRole="button"
              accessibilityLabel={tr('Télécharger le relevé PDF')}
            >
              {downloadingReleve ? (
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <Ionicons name="document-text-outline" size={18} color={theme.primary} />
              )}
              <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>
                {downloadingReleve ? tr('Préparation du relevé…') : tr('Télécharger le relevé (PDF)')}
              </Text>
            </TouchableOpacity>
            {loadingTransactions ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 30 }} />
            ) : transactionsList.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <Ionicons name="card-outline" size={36} color={theme.textSub} style={{ marginBottom: 8 }} />
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>{tr('Aucune transaction')}</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 380, marginTop: 10 }}>
                {transactionsList.map((tx) => {
                  const ok = tx.statut === 'confirme';
                  const ko = tx.statut === 'echoue';
                  const c = ok ? '#10b981' : ko ? '#ef4444' : '#f59e0b';
                  return (
                    <View key={tx.id} style={[styles.favRow, { borderBottomColor: theme.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.textMain, fontWeight: '800' }}>
                          {Number(tx.montant_total || 0).toLocaleString('fr-FR')} {tr('FCFA')}
                        </Text>
                        <Text style={{ color: theme.textMuted, fontSize: 11, marginTop: 2 }}>
                          {String(tx.methode || '').toUpperCase()} · {tx.transaction_ref || '—'}
                        </Text>
                        <Text style={{ color: theme.textSub, fontSize: 11 }}>
                          {tx.date_paiement ? new Date(tx.date_paiement).toLocaleString('fr-FR') : ''}
                        </Text>
                      </View>
                      <Text style={{ color: c, fontWeight: '800', fontSize: 11 }}>
                        {ok ? tr('Confirmé') : ko ? tr('Échoué') : tr('En attente')}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* Legal & CGU Modal */}
      <Modal visible={showLegalModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>{tr('Informations Légales')}</Text>
              <TouchableOpacity onPress={() => setShowLegalModal(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }}>
              <View style={{ gap: 14, paddingVertical: 6 }}>
                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="shield-checkmark" size={18} color="#10b981" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      {tr('Politique de confidentialité')}
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    {tr('Service Market collecte et traite vos données personnelles (nom, email, téléphone, localisation) conformément au RGPD et à la loi togolaise sur la protection des données. Vos informations ne sont jamais revendues à des tiers. Elles sont utilisées uniquement pour le fonctionnement de la plateforme, la mise en relation client-prestataire, et l\'amélioration de nos services.')}
                  </Text>
                </View>

                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="document-text" size={18} color="#38bdf8" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      {tr('Conditions Générales d\'Utilisation')}
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    {tr('En utilisant Service Market, vous acceptez les présentes CGU. La plateforme agit en tant qu\'intermédiaire entre clients et prestataires de services. Le paiement protégé (Flooz / T-Money / PayGate) garantit la protection des fonds jusqu\'à validation de la prestation. Tout litige peut être déclaré via l\'application et sera traité par notre équipe dans un délai de 72h.')}
                  </Text>
                </View>

                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="business" size={18} color="#f59e0b" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      {tr('Mentions légales')}
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    {tr('Service Market — Plateforme de services à domicile')}{'\n'}
                    {tr('Siège social : Lomé, Togo')}{'\n'}
                    {tr('Contact : contact@servicemarket.tg')}{'\n'}
                    {tr('Hébergement : OVH / Render — France')}{'\n'}
                    {tr('Directeur de la publication : Service Market SARL')}
                  </Text>
                </View>

                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="lock-closed" size={18} color="#a855f7" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      {tr('Sécurité & Paiements')}
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    {tr('Toutes les transactions passent par un paiement protégé. Les fonds sont retenus jusqu\'à la confirmation de la prestation par le client. Les prestataires peuvent retirer leurs gains via T-Money ou Flooz. La plateforme utilise le chiffrement TLS pour toutes les communications.')}
                  </Text>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  themeSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeSwatchDot: { width: 12, height: 12, borderRadius: 6 },
  releveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 10,
  },
  otpInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    height: 52,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 8,
    textAlign: 'center',
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    gap: 14,
  },
  avatarWrap: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginTop: 6,
  },
  loginBanner: {
    borderRadius: 18,
    overflow: 'hidden',
    marginTop: 14,
  },
  loginBannerGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  switchRoleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
    marginTop: 14,
  },
  switchIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
  },
  saveBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 10,
  },
  btnGradient: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1.5,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    gap: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    padding: 20,
  },
  themeCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  themeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  themeLabel: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  favRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  legalSection: {
    borderRadius: 16,
    padding: 14,
  },
});
