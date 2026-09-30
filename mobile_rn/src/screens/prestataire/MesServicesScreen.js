import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  TextInput,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

export default function MesServicesScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filterDispo, setFilterDispo] = useState('all'); // all | active | hidden
  const [togglingId, setTogglingId] = useState(null);

  // Endpoint dédié : uniquement les services du prestataire connecté
  const fetchMyServices = useCallback(
    () =>
      api
        .get('/services/mes_services/')
        .then((res) => setServices(Array.isArray(res.data) ? res.data : res.data?.results || []))
        .catch((err) => {
          console.warn('[MesServices] Fetch error:', err?.message);
          setServices([]);
        })
        .finally(() => {
          setLoading(false);
          setRefreshing(false);
        }),
    [user?.id] // eslint-disable-line react-hooks/exhaustive-deps -- relire quand le compte change
  );
  const rafraichir = () => {
    setRefreshing(true);
    fetchMyServices();
  };

  useEffect(() => {
    fetchMyServices();
  }, [fetchMyServices]);

  // Recharger au retour sur l'écran (après ajout / modification d'un service)
  useEffect(() => navigation.addListener('focus', () => fetchMyServices()), [navigation, fetchMyServices]);

  const toggleDisponibilite = async (svc) => {
    setTogglingId(svc.id);
    try {
      const res = await api.patch(`/services/${svc.id}/`, { disponibilite: !svc.disponibilite });
      setServices((prev) => prev.map((s) => (s.id === svc.id ? { ...s, disponibilite: res.data.disponibilite } : s)));
      showToast(res.data.disponibilite ? tr('Service visible par les clients') : tr('Service masqué'), 'info');
    } catch (err) {
      showToast(tr('Impossible de changer la visibilité.'), 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const totalActifs = services.filter((s) => s.disponibilite !== false).length;
  const totalMasques = services.filter((s) => s.disponibilite === false).length;
  const q = search.trim().toLowerCase();
  const filtered = services.filter((s) => {
    if (filterDispo === 'active' && s.disponibilite === false) return false;
    if (filterDispo === 'hidden' && s.disponibilite !== false) return false;
    if (q && !(s.nom?.toLowerCase().includes(q) || s.categorie?.nom?.toLowerCase().includes(q))) return false;
    return true;
  });

  const handleDeleteService = async (serviceId) => {
    const ok = await showConfirm(
      tr('Voulez-vous vraiment supprimer cette prestation ?'),
      tr('Suppression')
    );
    if (!ok) return;

    try {
      await api.delete(`/services/${serviceId}/`);
      showToast(tr('Service supprimé avec succès'), 'info');
      setServices((prev) => prev.filter((s) => s.id !== serviceId));
    } catch (err) {
      showToast(tr('Impossible de supprimer ce service'), 'error');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={tr('Mes Prestations')}
        showBack={true}
        navigation={navigation}
        onRefresh={rafraichir}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={rafraichir}
            tintColor={theme.primary}
          />
        }
      >
        {/* Top Button: Add service */}
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('AjouterService')}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            style={styles.addGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Ionicons name="add-circle" size={20} color="#ffffff" />
            <Text style={styles.addBtnText}>{tr('Ajouter une nouvelle prestation')}</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Recherche & filtres de visibilité */}
        {services.length > 0 && (
          <>
            <View style={[styles.searchBox, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
              <Ionicons name="search" size={16} color={theme.textSub} />
              <TextInput
                style={{ flex: 1, color: theme.textMain, fontSize: 14, height: 42 }}
                placeholder={tr('Rechercher un service ou une catégorie…')}
                placeholderTextColor={theme.textSub}
                value={search}
                onChangeText={setSearch}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {[
                { id: 'all', label: tr('Tous ({0})', [services.length]) },
                { id: 'active', label: tr('Actifs ({0})', [totalActifs]) },
                { id: 'hidden', label: tr('Masqués ({0})', [totalMasques]) },
              ].map((f) => (
                <TouchableOpacity
                  key={f.id}
                  style={[
                    styles.filterChip,
                    { backgroundColor: theme.card, borderColor: theme.border },
                    filterDispo === f.id && { backgroundColor: theme.primary, borderColor: theme.primary },
                  ]}
                  onPress={() => setFilterDispo(f.id)}
                >
                  <Text style={{ color: filterDispo === f.id ? '#ffffff' : theme.textMain, fontSize: 12, fontWeight: '700' }}>
                    {tr(f.label)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {loading ? (
          <SkeletonList count={4} lines={2} avatar />
        ) : filtered.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="construct-outline" size={44} color={theme.textSub} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>
              {services.length === 0 ? tr('Aucun service publié') : tr('Aucun service ne correspond')}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4 }}>
              {services.length === 0
                ? tr('Commencez à proposer vos compétences aux clients togolais dès maintenant.')
                : tr('Modifiez la recherche ou le filtre.')}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {filtered.map((svc) => (
              <View
                key={svc.id}
                style={[
                  styles.serviceCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <View style={styles.cardTop}>
                  <View style={styles.imgWrap}>
                    {(svc.image_url || svc.image) ? (
                      <Image source={{ uri: svc.image_url || svc.image }} style={styles.img} />
                    ) : (
                      <View style={[styles.imgPlaceholder, { backgroundColor: theme.surface }]}>
                        <Ionicons name="construct" size={22} color={theme.textSub} />
                      </View>
                    )}
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.serviceTitle, { color: theme.textMain }]} numberOfLines={1}>
                      {svc.nom || tr(svc.titre)}
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                      {svc.categorie?.nom || tr('Général')}
                    </Text>
                    <Text style={[styles.servicePrice, { color: theme.primary, marginTop: 4 }]}>
                      {typeof svc.prix === 'number' ? tr('{0} FCFA', [svc.prix.toLocaleString('fr-FR')]) : (svc.prix || tr('Sur devis'))}
                    </Text>
                    <Text
                      style={{
                        color: svc.disponibilite === false ? '#f59e0b' : '#10b981',
                        fontSize: 11,
                        fontWeight: '800',
                        marginTop: 4,
                      }}
                    >
                      {svc.disponibilite === false ? tr('● Masqué') : tr('● Visible')}
                    </Text>
                  </View>
                </View>

                <View style={[styles.cardActions, { borderTopColor: theme.border }]}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                    onPress={() => toggleDisponibilite(svc)}
                    disabled={togglingId === svc.id}
                  >
                    {togglingId === svc.id ? (
                      <ActivityIndicator size="small" color={theme.primary} />
                    ) : (
                      <>
                        <Ionicons name={svc.disponibilite === false ? 'eye-outline' : 'eye-off-outline'} size={16} color={theme.textMain} />
                        <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>
                          {svc.disponibilite === false ? tr('Afficher') : tr('Masquer')}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: theme.surface }]}
                    onPress={() => navigation.navigate('AjouterService', { serviceId: svc.id, service: svc })}
                  >
                    <Ionicons name="create-outline" size={16} color={theme.textMain} />
                    <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 13 }}>{tr('Modifier')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: 'rgba(239, 68, 68, 0.15)' }]}
                    onPress={() => handleDeleteService(svc.id)}
                  >
                    <Ionicons name="trash-outline" size={16} color="#ef4444" />
                    <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 13 }}>{tr('Supprimer')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  filterChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  addBtn: {
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
  },
  addGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  addBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 30,
    alignItems: 'center',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 10,
  },
  serviceCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  cardTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  imgWrap: {
    width: 64,
    height: 64,
    borderRadius: 14,
    overflow: 'hidden',
  },
  img: {
    width: '100%',
    height: '100%',
  },
  imgPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  servicePrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
});
