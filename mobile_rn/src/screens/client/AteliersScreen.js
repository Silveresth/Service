import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Linking,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import Header from '../../components/Header';
import InteractiveMap from '../../components/InteractiveMap';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

const VILLES = ['Toutes', 'Lomé', 'Kara', 'Kpalimé', 'Atakpamé', 'Sokodé', 'Tsévié', 'Dapaong'];

export default function AteliersScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const { user } = useAuth();

  const [ateliers, setAteliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedVille, setSelectedVille] = useState('Toutes');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'
  const [userLocation, setUserLocation] = useState(null);
  const [selectedAtelier, setSelectedAtelier] = useState(null);

  const isDriveSubscriber =
    user?.client_abonnement?.type_abonnement === 'drive' ||
    user?.abonnement?.type_abonnement === 'drive';

  const loadData = async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([
        api.get('/ateliers/'),
        api.get('/categories/').catch(() => ({ data: [] })),
      ]);
      setAteliers(Array.isArray(aRes.data) ? aRes.data : []);
      setCategories(Array.isArray(cRes.data) ? cRes.data : []);
    } catch (err) {
      console.warn('[Ateliers] Fetch error:', err);
      showToast('Impossible de charger les ateliers.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Try getting user location silently
    (async () => {
      try {
        const { status } = await Location.getForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          setUserLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
        }
      } catch (e) {}
    })();
  }, []);

  const filteredAteliers = useMemo(() => {
    return ateliers.filter((a) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        a.nom?.toLowerCase().includes(q) ||
        a.adresse?.toLowerCase().includes(q) ||
        a.prestataire?.nom_complet?.toLowerCase().includes(q) ||
        a.prestataire?.specialite?.toLowerCase().includes(q);

      const matchCity =
        selectedVille === 'Toutes' ||
        a.adresse?.toLowerCase().includes(selectedVille.toLowerCase()) ||
        a.nom?.toLowerCase().includes(selectedVille.toLowerCase());

      const matchCategory =
        selectedCategory === 'all' ||
        (a.prestataire?.specialite &&
          a.prestataire.specialite.toLowerCase().includes(selectedCategory.toLowerCase()));

      return matchSearch && matchCity && matchCategory;
    });
  }, [ateliers, search, selectedVille, selectedCategory]);

  const mapMarkers = useMemo(() => {
    return filteredAteliers
      .filter((a) => a.latitude && a.longitude)
      .map((a) => ({
        id: a.id,
        lat: parseFloat(a.latitude),
        lng: parseFloat(a.longitude),
        title: a.nom,
        snippet: `${a.adresse || 'Lomé, Togo'} • ${a.horaires || 'Ouvert'}`,
        phone: a.telephone || a.prestataire?.telephone || '',
      }));
  }, [filteredAteliers]);

  const handleCall = (phone) => {
    if (!phone) {
      showToast('Numéro non renseigné pour cet atelier', 'info');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  const handleNavigateGPS = (lat, lng, label) => {
    if (!lat || !lng) {
      showToast('Coordonnées GPS non disponibles pour cet atelier.', 'warning');
      return;
    }
    const scheme = Platform.select({
      ios: `maps:0,0?q=${lat},${lng}(${encodeURIComponent(label || 'Atelier')})`,
      android: `geo:0,0?q=${lat},${lng}(${encodeURIComponent(label || 'Atelier')})`,
    });
    const url = Platform.select({
      ios: `https://maps.apple.com/?daddr=${lat},${lng}`,
      android: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
    });

    Linking.canOpenURL(scheme || '')
      .then((supported) => {
        if (supported && scheme) {
          Linking.openURL(scheme);
        } else if (url) {
          Linking.openURL(url);
        }
      })
      .catch(() => {
        if (url) Linking.openURL(url);
      });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Ateliers & Garages Agréés"
        showBack={true}
        navigation={navigation}
        onRefresh={loadData}
      />

      <View style={{ flex: 1 }}>
        {/* Banner Drive */}
        {isDriveSubscriber && (
          <View style={[styles.driveBanner, { backgroundColor: '#0284c7' }]}>
            <Ionicons name="car-sport" size={20} color="#ffffff" />
            <Text style={styles.driveBannerText}>
              Abonné Drive : Assistance & Dépannage prioritaire dans tous nos ateliers partenaires !
            </Text>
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
                placeholder="Rechercher atelier, garage, quartier..."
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
            {VILLES.map((v) => {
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
          <View style={styles.loadingCenter}>
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ color: theme.textMuted, marginTop: 12 }}>Recherche des ateliers...</Text>
          </View>
        ) : viewMode === 'map' ? (
          /* MAP VIEW */
          <View style={{ flex: 1, marginTop: 10 }}>
            <InteractiveMap
              center={
                userLocation
                  ? userLocation
                  : mapMarkers.length > 0
                  ? { lat: mapMarkers[0].lat, lng: mapMarkers[0].lng }
                  : { lat: 6.12558, lng: 1.232456 }
              }
              zoom={13}
              markers={mapMarkers}
              userLocation={userLocation}
              onMarkerSelect={(m) => {
                const found = ateliers.find((a) => a.id === m.id);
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
                    {selectedAtelier.nom}
                  </Text>
                  <TouchableOpacity onPress={() => setSelectedAtelier(null)}>
                    <Ionicons name="close" size={20} color={theme.textSub} />
                  </TouchableOpacity>
                </View>
                <Text style={{ color: theme.textMuted, fontSize: 12, marginTop: 2 }}>
                  {selectedAtelier.adresse || 'Lomé, Togo'} • {selectedAtelier.horaires || 'Lun-Sam'}
                </Text>

                <View style={styles.cardActions}>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: '#10b981' }]}
                    onPress={() =>
                      handleNavigateGPS(
                        parseFloat(selectedAtelier.latitude),
                        parseFloat(selectedAtelier.longitude),
                        selectedAtelier.nom
                      )
                    }
                  >
                    <Ionicons name="navigate" size={16} color="#ffffff" />
                    <Text style={styles.actionBtnText}>Itinéraire</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, { backgroundColor: theme.primary }]}
                    onPress={() => handleCall(selectedAtelier.telephone)}
                  >
                    <Ionicons name="call" size={16} color="#ffffff" />
                    <Text style={styles.actionBtnText}>Appeler</Text>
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
                {filteredAteliers.length} atelier(s) trouvé(s)
              </Text>
            </View>

            {filteredAteliers.length === 0 ? (
              <View style={styles.emptyCenter}>
                <Text style={{ fontSize: 42, marginBottom: 12 }}>📍</Text>
                <Text style={[styles.emptyTitle, { color: theme.textMain }]}>Aucun atelier trouvé</Text>
                <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 6 }}>
                  Essayez de changer les filtres de ville ou votre recherche.
                </Text>
              </View>
            ) : (
              <View style={{ gap: 14 }}>
                {filteredAteliers.map((a) => {
                  const phone = a.telephone || a.prestataire?.telephone;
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
                          <Text style={[styles.atelierName, { color: theme.textMain }]}>{a.nom}</Text>
                          <Text style={[styles.atelierProvider, { color: theme.textMuted }]}>
                            {a.prestataire?.nom_complet || a.prestataire?.user?.username || 'Artisan certifié'}
                          </Text>
                        </View>
                        {a.est_actif && (
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeText}>Ouvert</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.cardInfoRow}>
                        <Ionicons name="location-outline" size={16} color={theme.textSub} />
                        <Text style={[styles.infoText, { color: theme.textMuted }]}>
                          {a.adresse || 'Lomé, Togo'}
                        </Text>
                      </View>

                      {!!a.horaires && (
                        <View style={styles.cardInfoRow}>
                          <Ionicons name="time-outline" size={16} color={theme.textSub} />
                          <Text style={[styles.infoText, { color: theme.textMuted }]}>{a.horaires}</Text>
                        </View>
                      )}

                      <View style={[styles.cardActions, { borderTopColor: theme.border, paddingTop: 12 }]}>
                        {hasGps && (
                          <TouchableOpacity
                            style={[styles.actionBtnOutline, { borderColor: '#10b981' }]}
                            onPress={() =>
                              handleNavigateGPS(parseFloat(a.latitude), parseFloat(a.longitude), a.nom)
                            }
                          >
                            <Ionicons name="navigate-outline" size={15} color="#10b981" />
                            <Text style={{ color: '#10b981', fontWeight: '700', fontSize: 12 }}>GPS</Text>
                          </TouchableOpacity>
                        )}

                        <TouchableOpacity
                          style={[styles.actionBtnOutline, { borderColor: theme.border }]}
                          onPress={() => handleCall(phone)}
                        >
                          <Ionicons name="call-outline" size={15} color={theme.textMain} />
                          <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 12 }}>Appel</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.actionBtnPrimary, { backgroundColor: theme.primary }]}
                          onPress={() => {
                            if (a.prestataire?.id) {
                              navigation.navigate('Chat', { prestataireId: a.prestataire.id });
                            } else {
                              showToast('Messagerie non disponible pour cet atelier', 'info');
                            }
                          }}
                        >
                          <Ionicons name="chatbubbles" size={15} color="#ffffff" />
                          <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 12 }}>Message</Text>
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
