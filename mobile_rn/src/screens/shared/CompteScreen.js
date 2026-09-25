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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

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

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        telephone: user.telephone || '',
        adresse: user.adresse || '',
      });
    }
  }, [user]);

  const handleSaveProfile = async () => {
    setSaving(true);
    try {
      const res = await api.patch('/auth/me/', form);
      updateUser(res.data);
      showToast('Profil mis à jour avec succès !', 'success');
      setEditMode(false);
    } catch (err) {
      showToast('Erreur lors de la mise à jour.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchRole = async () => {
    const nextRole = isPrestataire ? 'client' : 'prestataire';
    const ok = await showConfirm(
      `Voulez-vous basculer votre profil en mode ${nextRole === 'prestataire' ? 'Artisan / Prestataire' : 'Client'} ?`,
      'Changement de rôle'
    );
    if (!ok) return;

    try {
      const res = await api.patch('/auth/me/', { type_compte: nextRole });
      updateUser(res.data);
      showToast(`Mode ${nextRole} activé`, 'success');
    } catch (err) {
      showToast('Impossible de changer de rôle.', 'error');
    }
  };

  const handleLogout = async () => {
    const ok = await showConfirm(
      'Voulez-vous vraiment vous déconnecter de votre compte ?',
      'Déconnexion'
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
      setFavoritesList(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setFavoritesList([]);
    } finally {
      setLoadingFavs(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Mon Compte"
        showBack={false}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.avatarWrap}>
            <Ionicons name="person" size={32} color="#ffffff" />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.profileName, { color: theme.textMain }]}>
              {user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username : 'Visiteur'}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
              {user?.email || 'Non connecté'}
            </Text>

            <View style={[styles.roleBadge, { backgroundColor: isPrestataire ? 'rgba(56, 189, 248, 0.15)' : 'rgba(16, 185, 129, 0.15)' }]}>
              <Text style={{ color: isPrestataire ? '#38bdf8' : '#10b981', fontSize: 11, fontWeight: '800' }}>
                {isPrestataire ? 'ARTISAN PRESTATAIRE' : 'CLIENT PARTICULIER'}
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
                Se connecter ou s'inscrire
              </Text>
            </LinearGradient>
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
                {isPrestataire ? 'Basculer en mode Client' : 'Basculer en mode Artisan'}
              </Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                {isPrestataire ? 'Commander des prestations' : 'Gérer mes devis et services'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>
        )}

        {/* Profile Info & Edit form */}
        {user && (
          <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Informations personnelles</Text>
              <TouchableOpacity onPress={() => setEditMode(!editMode)}>
                <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>
                  {editMode ? 'Annuler' : 'Modifier'}
                </Text>
              </TouchableOpacity>
            </View>

            {editMode ? (
              <View style={{ gap: 10, marginTop: 12 }}>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>Prénom</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.first_name}
                    onChangeText={(val) => setForm((f) => ({ ...f, first_name: val }))}
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>Nom</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.last_name}
                    onChangeText={(val) => setForm((f) => ({ ...f, last_name: val }))}
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>Téléphone</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.telephone}
                    onChangeText={(val) => setForm((f) => ({ ...f, telephone: val }))}
                    keyboardType="phone-pad"
                  />
                </View>
                <View>
                  <Text style={[styles.inputLabel, { color: theme.textMuted }]}>Adresse / Quartier</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
                    value={form.adresse}
                    onChangeText={(val) => setForm((f) => ({ ...f, adresse: val }))}
                  />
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
                      <Text style={{ color: '#ffffff', fontWeight: '800' }}>Enregistrer</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={{ gap: 10, marginTop: 12 }}>
                <View style={styles.infoRow}>
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>Téléphone</Text>
                  <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>
                    {user.telephone || 'Non renseigné'}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>Ville / Quartier</Text>
                  <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>
                    {user.adresse || 'Lomé, Togo'}
                  </Text>
                </View>
              </View>
            )}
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
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>Thème & Apparence</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                Actuel : {themes[themeId]?.label || 'Sombre'}
              </Text>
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
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>Mes Favoris</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>Artisans enregistrés</Text>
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
                <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>Mon Abonnement</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>Gérer mes avantages</Text>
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
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>Notifications</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>Alertes et messages récents</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
          </TouchableOpacity>

          {/* Legal & CGU shortcut */}
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => setShowLegalModal(true)}
          >
            <View style={[styles.menuIcon, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Ionicons name="shield-checkmark" size={18} color="#10b981" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.menuItemTitle, { color: theme.textMain }]}>Informations Légales & CGU</Text>
              <Text style={{ color: theme.textMuted, fontSize: 12 }}>Confidentialité, mentions & conformité</Text>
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
            <Text style={{ color: '#ef4444', fontWeight: '800', fontSize: 15 }}>Se déconnecter</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Theme Picker Modal */}
      <Modal visible={showThemeModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.themeCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Choisir un thème</Text>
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
                    <Text style={{ fontSize: 20 }}>{t.icon}</Text>
                    <Text style={[styles.themeLabel, { color: theme.textMain }]}>{t.label}</Text>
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
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Mes Favoris</Text>
              <TouchableOpacity onPress={() => setShowFavorites(false)}>
                <Ionicons name="close" size={22} color={theme.textSub} />
              </TouchableOpacity>
            </View>

            {loadingFavs ? (
              <ActivityIndicator color={theme.primary} style={{ marginVertical: 30 }} />
            ) : favoritesList.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                <Text style={{ fontSize: 36, marginBottom: 8 }}>❤️</Text>
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>Aucun artisan favori</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 300, marginTop: 10 }}>
                {favoritesList.map((fav, i) => (
                  <View key={i} style={[styles.favRow, { borderBottomColor: theme.border }]}>
                    <Ionicons name="person-circle" size={32} color={theme.primary} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: theme.textMain, fontWeight: '700' }}>
                        {fav.prestataire?.nom_complet || 'Artisan favori'}
                      </Text>
                    </View>
                  </View>
                ))}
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
              <Text style={[styles.modalTitle, { color: theme.textMain }]}>Informations Légales</Text>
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
                      Politique de confidentialité
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    Service Market collecte et traite vos données personnelles (nom, email, téléphone, localisation)
                    conformément au RGPD et à la loi togolaise sur la protection des données. Vos informations ne sont
                    jamais revendues à des tiers. Elles sont utilisées uniquement pour le fonctionnement de la plateforme,
                    la mise en relation client-prestataire, et l'amélioration de nos services.
                  </Text>
                </View>

                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="document-text" size={18} color="#38bdf8" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      Conditions Générales d'Utilisation
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    En utilisant Service Market, vous acceptez les présentes CGU. La plateforme agit en tant
                    qu'intermédiaire entre clients et prestataires de services. Le paiement sécurisé via escrow
                    (Flooz / T-Money / PayGate) garantit la protection des fonds jusqu'à validation de la prestation.
                    Tout litige peut être déclaré via l'application et sera traité par notre équipe dans un délai de 72h.
                  </Text>
                </View>

                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="business" size={18} color="#f59e0b" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      Mentions légales
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    Service Market — Plateforme de services à domicile{'\n'}
                    Siège social : Lomé, Togo{'\n'}
                    Contact : contact@servicemarket.tg{'\n'}
                    Hébergement : OVH / Render — France{'\n'}
                    Directeur de la publication : Service Market SARL
                  </Text>
                </View>

                <View style={[styles.legalSection, { backgroundColor: theme.surface }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Ionicons name="lock-closed" size={18} color="#a855f7" />
                    <Text style={{ color: theme.textMain, fontWeight: '800', fontSize: 14 }}>
                      Sécurité & Paiements
                    </Text>
                  </View>
                  <Text style={{ color: theme.textMuted, fontSize: 12, lineHeight: 18 }}>
                    Toutes les transactions passent par un système escrow sécurisé. Les fonds sont retenus jusqu'à
                    la confirmation de la prestation par le client. Les prestataires peuvent retirer leurs gains via
                    T-Money ou Flooz. La plateforme utilise le chiffrement TLS pour toutes les communications.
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
