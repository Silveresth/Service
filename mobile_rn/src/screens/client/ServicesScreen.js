import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import { useTheme } from '../../context/ThemeContext';
import api from '../../api/axios';
import { nomPrestataire, noteAffichee } from '../../utils/reservation';
import { distanceKm, getCurrentPosition } from '../../utils/geo';
import NearbyCard from '../../components/NearbyCard';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import ReservationRapide from '../../components/ReservationRapide';

import { tr } from '../../i18n';
const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ServicesScreen({ navigation, route }) {
  const [serviceRapide, setServiceRapide] = useState(null);
  const { theme } = useTheme();

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(route.params?.categoryId || 'all');
  const [viewMode, setViewMode] = useState('proximite'); // 'proximite' | 'grid'
  const [ateliers, setAteliers] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [gpsDestination, setGpsDestination] = useState(null);

  useEffect(() => {
    getCurrentPosition({ withAddress: true }).then((pos) => pos && setUserLocation(pos));
  }, []);

  // Nouvelle catégorie demandée par la navigation : elle devient le filtre actif
  // (ajustement pendant l'affichage, uniquement quand le paramètre change)
  const categorieDemandee = route.params?.categoryId;
  const [derniereDemande, setDerniereDemande] = useState(categorieDemandee);
  if (categorieDemandee !== derniereDemande) {
    setDerniereDemande(categorieDemandee);
    if (categorieDemandee) setActiveCategory(categorieDemandee);
  }

  const prestataireId = route.params?.prestataireId;

  // Lecture seule (l'état n'est modifié qu'à la réponse) ; loadData y ajoute l'indicateur
  const lireDonnees = () =>
    Promise.all([
      api.get('/categories/'),
      // Filtre serveur sur un prestataire (depuis la liste des ateliers)
      api.get('/services/', { params: prestataireId ? { prestataire: prestataireId } : {} }),
      api.get('/ateliers/', { params: prestataireId ? { prestataire: prestataireId } : {} }).catch(() => ({ data: [] })),
    ])
      .then(([cRes, sRes, aRes]) => {
        const aList = aRes.data?.results || aRes.data || [];
        setAteliers(Array.isArray(aList) ? aList : []);
        setCategories(Array.isArray(cRes.data) ? cRes.data : []);
        const sList = sRes.data?.results || sRes.data || [];
        setServices(Array.isArray(sList) ? sList : []);
      })
      .catch((err) => console.warn('[ServicesScreen] Error fetching services:', err))
      .finally(() => setLoading(false));

  const loadData = () => {
    setLoading(true);
    return lireDonnees();
  };

  useEffect(() => {
    lireDonnees();
  }, [prestataireId]);

  const filteredServices = useMemo(() => {
    return services.filter((svc) => {
      // Category filter
      if (activeCategory !== 'all') {
        const catId = svc.categorie?.id || svc.categorie;
        if (String(catId) !== String(activeCategory)) return false;
      }
      // Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = (svc.nom || svc.titre)?.toLowerCase().includes(q);
        const descMatch = svc.description?.toLowerCase().includes(q);
        const providerMatch =
          svc.prestataire?.user?.username?.toLowerCase().includes(q) ||
          svc.prestataire?.user?.first_name?.toLowerCase().includes(q) ||
          svc.prestataire?.user?.last_name?.toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !providerMatch) return false;
      }

      return true;
    });
  }, [services, activeCategory, searchQuery]);

  const servicesProches = useMemo(() => {
    const atelierParPrestataire = new Map();
    ateliers.forEach((a) => {
      const pid = a.prestataire?.id;
      if (pid && !atelierParPrestataire.has(pid)) atelierParPrestataire.set(pid, a);
    });
    return filteredServices
      .map((svc) => {
        const atelier = atelierParPrestataire.get(svc.prestataire?.id) || null;
        const dist =
          atelier && userLocation ? distanceKm(userLocation.lat, userLocation.lng, atelier.latitude, atelier.longitude) : null;
        return { svc, atelier, dist };
      })
      .sort((a, b) => {
        if ((a.dist ?? Infinity) !== (b.dist ?? Infinity)) return (a.dist ?? Infinity) - (b.dist ?? Infinity);
        return (Number(b.svc.note_avg) || 0) - (Number(a.svc.note_avg) || 0);
      });
  }, [filteredServices, ateliers, userLocation]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={route.params?.prestataireNom ? tr('Services · {0}', [route.params.prestataireNom]) : tr('Services')}
        showBack={true}
        navigation={navigation}
        onRefresh={loadData}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90 }}>
        {/* Search row & View Mode toggle */}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.inputBg, borderColor: theme.inputBorder },
            ]}
          >
            <Ionicons name="search" size={18} color={theme.textSub} style={{ marginRight: 8 }} />
            <TextInput
              style={[styles.searchInput, { color: theme.textMain }]}
              placeholder={tr('Rechercher un service, artisan...')}
              placeholderTextColor={theme.textSub}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {!!searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={theme.textSub} />
              </TouchableOpacity>
            )}
          </View>

          {/* Grid / List Switcher */}
          <View style={[styles.viewSwitch, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <TouchableOpacity
              style={[styles.viewBtn, viewMode === 'proximite' && { backgroundColor: theme.primary }]}
              onPress={() => setViewMode('proximite')}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === 'proximite' }}
              accessibilityLabel={tr('Afficher les services à proximité')}
            >
              <Ionicons name="navigate" size={16} color={viewMode === 'proximite' ? '#ffffff' : theme.textSub} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.viewBtn, viewMode === 'grid' && { backgroundColor: theme.primary }]}
              onPress={() => setViewMode('grid')}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === 'grid' }}
              accessibilityLabel={tr('Afficher sous forme de cartes')}
            >
              <Ionicons name="grid" size={16} color={viewMode === 'grid' ? '#ffffff' : theme.textSub} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Categories Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 16 }}
          contentContainerStyle={{ gap: 8 }}
        >
          <TouchableOpacity
            style={[
              styles.chip,
              { backgroundColor: theme.card, borderColor: theme.border },
              activeCategory === 'all' && {
                backgroundColor: theme.primary,
                borderColor: theme.primary,
              },
            ]}
            onPress={() => setActiveCategory('all')}
          >
            <Text
              style={[
                styles.chipText,
                { color: theme.textMain },
                activeCategory === 'all' && { color: '#ffffff', fontWeight: '800' },
              ]}
            >
              {tr('Tous')}
            </Text>
          </TouchableOpacity>

          {categories.map((c) => {
            const isSelected = String(activeCategory) === String(c.id);
            return (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.chip,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  isSelected && {
                    backgroundColor: theme.primary,
                    borderColor: theme.primary,
                  },
                ]}
                onPress={() => setActiveCategory(c.id)}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: theme.textMain },
                    isSelected && { color: '#ffffff', fontWeight: '800' },
                  ]}
                >
                  {tr(c.nom)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Count & Reset filter */}
        <View style={styles.countRow}>
          <Text style={[styles.countText, { color: theme.textMain }]}>
            {loading
              ? tr('Chargement…')
              : tr('{0} prestation{1}', [filteredServices.length, filteredServices.length > 1 ? 's' : ''])}
          </Text>

          {(searchQuery || activeCategory !== 'all') && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
            >
              <Ionicons name="close-circle" size={14} color="#ef4444" />
              <Text style={styles.clearBtnText}>{tr('Effacer filtres')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {viewMode === 'proximite' && !loading && (
          <View style={styles.locRow}>
            <Ionicons name="location" size={13} color={theme.primary} />
            <Text style={{ color: theme.textSub, fontSize: 12, flex: 1 }} numberOfLines={1}>
              {userLocation
                ? userLocation.ville
                  ? tr('Triés par distance · autour de vous à {0}', [userLocation.ville])
                  : tr('Triés par distance depuis votre position')
                : tr('Activez la localisation pour trier par distance')}
            </Text>
            {!userLocation && (
              <TouchableOpacity
                onPress={() => getCurrentPosition({ withAddress: true }).then((pos) => pos && setUserLocation(pos))}
              >
                <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '800' }}>{tr('Activer')}</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Loading Spinner */}
        {loading && (
          <SkeletonList count={4} lines={2} media />
        )}

        {/* Empty State */}
        {!loading && filteredServices.length === 0 && (
          <View style={styles.emptyContainer}>
            <Ionicons name="search-outline" size={44} color={theme.textSub} style={{ marginBottom: 10 }} />
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>{tr('Aucun résultat')}</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4 }}>
              {tr('Essayez avec un autre mot-clé ou catégorie')}
            </Text>
          </View>
        )}

        {/* GRID VIEW */}
        {!loading && filteredServices.length > 0 && viewMode === 'grid' && (
          <View style={styles.gridContainer}>
            {filteredServices.map((svc) => {
              const plan = svc.prestataire?.type_abonnement || 'standard';
              const rating = noteAffichee(svc.note_avg || svc.prestataire?.note_moyenne);

              return (
                <TouchableOpacity
                  key={svc.id}
                  style={[
                    styles.gridCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                    plan === 'prestige' && { borderColor: '#f59e0b' },
                    plan === 'pro' && { borderColor: '#10b981' },
                  ]}
                  onPress={() => navigation.navigate('ServiceDetail', { id: svc.id })}
                  activeOpacity={0.8}
                >
                  <View style={styles.gridImgWrap}>
                    {svc.image_url || svc.image ? (
                      <Image source={{ uri: svc.image_url || svc.image }} style={styles.gridImg} />
                    ) : (
                      <View style={[styles.gridImgPlaceholder, { backgroundColor: theme.surface }]}>
                        <Ionicons name="construct-outline" size={24} color={theme.textSub} />
                      </View>
                    )}
                    {plan === 'prestige' && (
                      <View style={[styles.badge, { backgroundColor: '#f59e0b' }]}>
                        <Text style={styles.badgeText}>{tr('PRESTIGE')}</Text>
                      </View>
                    )}
                    {plan === 'pro' && (
                      <View style={[styles.badge, { backgroundColor: '#10b981' }]}>
                        <Text style={styles.badgeText}>{tr('PRO')}</Text>
                      </View>
                    )}
                  </View>

                  <Text style={[styles.gridTitle, { color: theme.textMain }]} numberOfLines={1}>
                    {svc.nom || tr(svc.titre)}
                  </Text>

                  <Text style={[styles.gridProvider, { color: theme.textMuted }]} numberOfLines={1}>
                    {nomPrestataire(svc.prestataire)}
                  </Text>

                  <View style={styles.gridFooter}>
                    <Text style={[styles.gridPrice, { color: theme.primary }]}>
                      {typeof svc.prix === 'number' ? tr('{0} F', [Number(svc.prix).toLocaleString('fr-FR')]) : (svc.prix || tr('Devis'))}
                    </Text>
                    <View style={styles.gridRating}>
                      <Ionicons name="star" size={11} color="#f59e0b" />
                      <Text style={styles.gridRatingText}>{rating || tr('Nouveau')}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* VUE « À PROXIMITÉ » (par défaut) : même présentation que l'accueil */}
        {!loading && filteredServices.length > 0 && viewMode === 'proximite' && (
          <View style={styles.listContainer}>
            {servicesProches.map(({ svc, atelier, dist }) => {
              const p = svc.prestataire || {};
              return (
                <NearbyCard
                  key={svc.id}
                  title={svc.nom || svc.titre}
                  subtitle={[nomPrestataire(p), svc.categorie?.nom].filter(Boolean).join(' · ')}
                  photo={svc.image_url || svc.image || p.photo_url}
                  verifie={p.statut_verification === 'verifie'}
                  distanceKm={dist}
                  ville={p.ville}
                  note={noteAffichee(svc.note_avg || p.note_moyenne)}
                  nbAvis={svc.nb_notes}
                  onPress={() => navigation.navigate('ServiceDetail', { id: svc.id })}
                  onGps={
                    atelier?.latitude && atelier?.longitude
                      ? () =>
                          setGpsDestination({
                            latitude: atelier.latitude,
                            longitude: atelier.longitude,
                            nom: atelier.nom || nomPrestataire(p),
                            adresse: atelier.adresse,
                            telephone: atelier.telephone,
                          })
                      : undefined
                  }
                  onBook={() => setServiceRapide(svc)}
                />
              );
            })}
          </View>
        )}

      </ScrollView>

      <GPSNavigationModal destination={gpsDestination} onClose={() => setGpsDestination(null)} />
      <ReservationRapide service={serviceRapide} onClose={() => setServiceRapide(null)} navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    marginBottom: 14,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  viewSwitch: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  viewBtn: {
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  countText: {
    fontSize: 15,
    fontWeight: '800',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  clearBtnText: {
    color: '#ef4444',
    fontSize: 11,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 50,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridCard: {
    width: (SCREEN_WIDTH - 44) / 2,
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
  },
  gridImgWrap: {
    height: 90,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 8,
  },
  gridImg: {
    width: '100%',
    height: '100%',
  },
  gridImgPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  gridTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  gridProvider: {
    fontSize: 12,
    marginBottom: 8,
  },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    paddingTop: 8,
  },
  gridPrice: {
    fontSize: 13,
    fontWeight: '800',
  },
  gridRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  gridRatingText: {
    color: '#f59e0b',
    fontSize: 11,
    fontWeight: '700',
  },
  listContainer: {
    gap: 10,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -6,
    marginBottom: 12,
  },
});
