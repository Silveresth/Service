import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import InteractiveMap from '../../components/InteractiveMap';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { distanceKm, formatDistance, getCurrentPosition } from '../../utils/geo';
import api from '../../api/axios';
import { tr } from '../../i18n';

const TOUTES = 'Toutes';

const nomPrestataire = (p) =>
  `${p?.user?.first_name || ''} ${p?.user?.last_name || ''}`.trim() || p?.user?.username || 'Artisan';

export default function AteliersScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const { user } = useAuth();

  const [ateliers, setAteliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedVille, setSelectedVille] = useState(TOUTES);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'
  const [userLocation, setUserLocation] = useState(null);
  const [selectedAtelier, setSelectedAtelier] = useState(null);
  const [gpsDestination, setGpsDestination] = useState(null);

  const isDriveSubscriber = user?.client_abonnement?.type_abonnement === 'drive';

  // Lecture seule (l'état n'est modifié qu'à la réponse) ; loadData y ajoute l'indicateur
  const lireAteliers = () =>
    api
      .get('/ateliers/')
      .then((res) => setAteliers(Array.isArray(res.data) ? res.data : res.data?.results || []))
      .catch(() => showToast(tr('Impossible de charger les ateliers.'), 'error'))
      .finally(() => setLoading(false));

  const loadData = () => {
    setLoading(true);
    return lireAteliers();
  };

  useEffect(() => {
    lireAteliers(); // loading vaut déjà true au premier affichage
    getCurrentPosition().then((pos) => pos && setUserLocation(pos));
  }, []);

  // Distance réelle depuis la position de l'utilisateur
  const ateliersAvecDistance = useMemo(
    () =>
      ateliers.map((a) => ({
        ...a,
        distance: userLocation ? distanceKm(userLocation.lat, userLocation.lng, a.latitude, a.longitude) : null,
        ville: (a.prestataire?.ville || '').trim(),
      })),
    [ateliers, userLocation]
  );

  // Villes RÉELLES : celles renseignées par les prestataires (aucune liste figée)
  const villes = useMemo(() => {
    const set = new Set(ateliersAvecDistance.map((a) => a.ville).filter(Boolean));
    return [TOUTES, ...Array.from(set).sort((x, y) => x.localeCompare(y, 'fr'))];
  }, [ateliersAvecDistance]);

  const filteredAteliers = useMemo(() => {
    const q = search.toLowerCase().trim();
    return ateliersAvecDistance
      .filter((a) => {
        const matchSearch =
          !q ||
          a.nom?.toLowerCase().includes(q) ||
          a.adresse?.toLowerCase().includes(q) ||
          a.ville.toLowerCase().includes(q) ||
          nomPrestataire(a.prestataire).toLowerCase().includes(q) ||
          a.prestataire?.specialite?.toLowerCase().includes(q);
        const matchCity = selectedVille === TOUTES || a.ville === selectedVille;
        return matchSearch && matchCity;
      })
      .sort((x, y) => (x.distance ?? Infinity) - (y.distance ?? Infinity));
  }, [ateliersAvecDistance, search, selectedVille]);

  const mapMarkers = useMemo(
    () =>
      filteredAteliers
        .filter((a) => a.latitude && a.longitude)
        .map((a) => ({
          id: a.id,
          lat: parseFloat(a.latitude),
          lng: parseFloat(a.longitude),
          title: a.nom,
          snippet: [a.adresse, a.distance != null ? formatDistance(a.distance) : null].filter(Boolean).join(' • '),
        })),
    [filteredAteliers]
  );

  const handleCall = (phone) => {
    if (!phone) {
      showToast(tr('Numéro non renseigné pour cet atelier'), 'info');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  // Navigation GPS interne à l'application (plus de redirection vers Google Maps)
  const handleNavigateGPS = (a) => {
    if (!a.latitude || !a.longitude) {
      showToast(tr('Coordonnées GPS non disponibles pour cet atelier.'), 'warning');
      return;
    }
    setGpsDestination({
      latitude: a.latitude,
      longitude: a.longitude,
      nom: a.nom,
      adresse: a.adresse,
      telephone: a.telephone,
    });
  };

  const voirServices = (a) => {
    if (!a.prestataire?.id) return;
    navigation.navigate('Services', { prestataireId: a.prestataire.id, prestataireNom: nomPrestataire(a.prestataire) });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={tr('Ateliers & Garages Agréés')}
        showBack={true}
        navigation={navigation}
        onRefresh={loadData}
      />

      <View style={{ flex: 1 }}>
        {/* Banner Drive */}
        {isDriveSubscriber && (
          <View style={[styles.driveBanner, { backgroundColor: '#0284c7' }]}>
            <Ionicons name="car-sport" size={20} color="#ffffff" />
            <Text style={styles.driveBannerText}>{tr('Formule Plus active : jusqu\'à 10 réservations par jour.')}</Text>
          </View>
        )}

        {/* Top Controls: Search & Toggle List/Map */}
        <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
          <View style={styles.searchRow}>
            <View
              style={[
                styles.searchBox,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, flex: 1 },
              ]}
            >
              <Ionicons name="search" size={18} color={theme.textSub} style={{ marginRight: 8 }} />
              <TextInput
                style={[styles.searchInput, { color: theme.textMain }]}
                placeholder={tr('Rechercher un atelier, une ville, un artisan…')}
                placeholderTextColor={theme.textSub}
                value={search}
                onChangeText={setSearch}
              />
              {!!search && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <Ionicons name="close-circle" size={18} color={theme.textSub} />
                </TouchableOpacity>
              )}
            </View>

            {/* View Mode Toggle Button */}
            <TouchableOpacity
              style={[
                styles.toggleModeBtn,
                {
                  backgroundColor: viewMode === 'map' ? theme.primary : theme.card,
                  borderColor: theme.border,
                },
              ]}
              onPress={() => setViewMode(viewMode === 'map' ? 'list' : 'map')}
            >
              <Ionicons
                name={viewMode === 'map' ? 'list' : 'map'}
                size={20}
                color={viewMode === 'map' ? '#ffffff' : theme.textMain}
              />
            </TouchableOpacity>
          </View>

          {/* City Filter Pills */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 10 }}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
          >
            {villes.map((v) => {
              const isSelected = selectedVille === v;
              return (
                <TouchableOpacity
                  key={v}
                  style={[
                    styles.cityPill,
                    { backgroundColor: theme.card, borderColor: theme.border },
                    isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                  ]}
                  onPress={() => setSelectedVille(v)}
                >
                  <Text
                    style={[
                      styles.cityPillText,
                      { color: theme.textSub },
                      isSelected && { color: '#ffffff', fontWeight: '800' },
                    ]}
                  >
                    {v}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {loading ? (
          <View style={{ paddingTop: 4 }}><SkeletonList count={4} lines={2} avatar /></View>
        ) : viewMode === 'map' ? (
          /* MAP VIEW */
          <View style={{ flex: 1, marginTop: 10 }}>
            <InteractiveMap
              center={
                userLocation
                  ? { lat: userLocation.lat, lng: userLocation.lng }
                  : mapMarkers.length > 0
                  ? { lat: mapMarkers[0].lat, lng: mapMarkers[0].lng }
                  : { lat: 6.12558, lng: 1.232456 }
              }
              zoom={13}
              markers={mapMarkers}
              userLocation={userLocation}
              onMarkerSelect={(m) => {
                const found = filteredAteliers.find((a) => a.id === m.id);
                if (found) setSelectedAtelier(found);
              }}
              height="100%"
            />

            {/* Bottom floating details card if atelier selected */}
            {selectedAtelier && (
              <View
                style={[
                  styles.mapAtelierCard,
                  { backgroundColor: theme.card, borderColor: theme.border, bottom: insets.bottom + 20 },
                ]}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.atelierName, { color: theme.textMain, flex: 1 }]} numberOfLines={1}>
                    {tr(selectedAtelier.nom)}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedAtelier(null)}>
                    <Ionicons name="close" size={20} color={theme.textSub} />
                  </TouchableOpacity>
                </View>
                <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                  {[selectedAtelier.adresse, selectedAtelier.distance != null ? formatDistance(selectedAtelier.distance) : null]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#10b981' }]}
                    onPress={() => handleNavigateGPS(selectedAtelier)}
                  >
                    <Ionicons name="navigate" size={16} color="#ffffff" />
                    <Text style={styles.actionBtnText}>{tr('Itinéraire')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                    onPress={() => handleCall(selectedAtelier.telephone)}
                  >
                    <Ionicons name="call" size={16} color="#ffffff" />
                    <Text style={styles.actionBtnText}>{tr('Appeler')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        ) : (
          /* LIST VIEW */
          <ScrollView
            contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Header info */}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                {filteredAteliers.length} {tr('atelier(s) trouvé(s)')}
              </Text>
            </View>

            {filteredAteliers.length === 0 ? (
              <View style={styles.emptyCenter}>
                <Ionicons name="storefront-outline" size={42} color={theme.textSub} style={{ marginBottom: 12 }} />
                <Text style={[styles.emptyTitle, { color: theme.textMain }]}>{tr('Aucun atelier trouvé')}</Text>
                <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 6 }}>
                  {tr('Essayez de changer les filtres de ville ou votre recherche.')}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 14 }}>
                {filteredAteliers.map((a) => {
                  const phone = a.telephone;
                  const hasGps = !!a.latitude && !!a.longitude;

                  return (
                    <View
                      key={a.id}
                      style={[
                        styles.atelierCard,
                        { backgroundColor: theme.card, borderColor: theme.border },
                      ]}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.storeIconWrap}>
                          <Ionicons name="storefront" size={22} color="#10b981" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.atelierName, { color: theme.textMain }]}>{tr(a.nom)}</Text>
                          <Text style={[styles.atelierProvider, { color: theme.textMuted }]}>
                            {nomPrestataire(a.prestataire)}
                            {a.prestataire?.specialite ? ` · ${a.prestataire.specialite}` : ''}
                          </Text>
                        </View>
                        {a.distance != null && (
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeText}>{formatDistance(a.distance)}</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.cardInfoRow}>
                        <Ionicons name="location-outline" size={16} color={theme.textSub} />
                        <Text style={[styles.infoText, { color: theme.textMuted, flex: 1 }]}>
                          {[a.adresse, a.ville].filter(Boolean).join(' · ') || tr('Adresse non renseignée')}
                        </Text>
                      </View>

                      <View style={[styles.cardActions, { borderTopColor: theme.border, paddingTop: 12 }]}>
                        {hasGps && (
                          <TouchableOpacity
                            style={[styles.actionBtnOutline, { borderColor: '#10b981' }]}
                            onPress={() => handleNavigateGPS(a)}
                          >
                            <Ionicons name="navigate-outline" size={15} color="#10b981" />
                            <Text style={{ color: '#10b981', fontWeight: '700', fontSize: 12 }}>{tr('GPS')}</Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={[styles.actionBtnOutline, { borderColor: theme.border }]}
                          onPress={() => handleCall(phone)}
                        >
                          <Ionicons name="call-outline" size={15} color={theme.textMain} />
                          <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 12 }}>{tr('Appel')}</Text>
                        </TouchableOpacity>

                        {/* Le chat s'ouvre après une réservation : on propose donc ses services */}
                        <TouchableOpacity
                          style={[styles.actionBtnPrimary, { backgroundColor: theme.primary }]}
                          onPress={() => voirServices(a)}
                        >
                          <Ionicons name="briefcase" size={15} color="#ffffff" />
                          <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>{tr('Services')}</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </ScrollView>
        )}
      </View>
      <GPSNavigationModal destination={gpsDestination} onClose={() => setGpsDestination(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  driveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  driveBannerText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchBox: {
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
  toggleModeBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cityPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  cityPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 50,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  atelierCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  storeIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  atelierName: {
    fontSize: 15,
    fontWeight: '800',
  },
  atelierProvider: {
    fontSize: 12,
    marginTop: 2,
  },
  activeBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeText: {
    color: '#10b981',
    fontSize: 11,
    fontWeight: '800',
  },
  cardInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  infoText: {
    fontSize: 13,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    borderTopWidth: 1,
  },
  actionBtnOutline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 6,
  },
  actionBtnPrimary: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    gap: 6,
  },
  mapAtelierCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 8,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  actionBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '800',
  },
});
