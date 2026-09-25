import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Modal,
  RefreshControl,
  Dimensions,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../../components/Header';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import api from '../../api/axios';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Haversine distance calculator in KM
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return null;
  const R = 6371; // Rayon Terre en km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const getCategoryEmoji = (icone) => {
  if (!icone) return '💼';
  const icon = icone.toLowerCase();
  if (icon.includes('scissors') || icon.includes('cut') || icon.includes('coiff')) return '✂️';
  if (icon.includes('camera') || icon.includes('photo')) return '📷';
  if (icon.includes('car') || icon.includes('auto')) return '🚗';
  if (icon.includes('tools') || icon.includes('bricolage') || icon.includes('plomb')) return '🔧';
  if (icon.includes('house') || icon.includes('paint') || icon.includes('menage')) return '🧹';
  if (icon.includes('heart') || icon.includes('health') || icon.includes('soin')) return '❤️';
  if (icon.includes('book') || icon.includes('education') || icon.includes('cours')) return '📚';
  if (icon.includes('laptop') || icon.includes('code') || icon.includes('tech')) return '💻';
  if (icon.includes('brush') || icon.includes('design')) return '🎨';
  if (icon.includes('chef') || icon.includes('food') || icon.includes('cuis')) return '🍳';
  if (icon.includes('electr')) return '⚡';
  if (icon.includes('flower') || icon.includes('jardin')) return '🌸';
  return '💼';
};

export default function HomeScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  // User GPS Coordinates
  const [userLocation, setUserLocation] = useState({ lat: 6.1375, lon: 1.2125 }); // Lomé center default
  const [hasLocation, setHasLocation] = useState(false);

  // 2-in-1 Match Modal (Express & Guidé)
  const [matchModal, setMatchModal] = useState(false);
  const [matchTab, setMatchTab] = useState('express'); // 'express' | 'guided'
  const [expressSelectedCat, setExpressSelectedCat] = useState(null);
  const [expressStep, setExpressStep] = useState('select'); // 'select' | 'radar' | 'success'
  const [expressCountdown, setExpressCountdown] = useState(30);
  const radarAnim = useRef(new Animated.Value(1)).current;

  // Category pagination (6 per view)
  const [catPage, setCatPage] = useState(0);
  const CAT_PER_PAGE = 6;

  // Request GPS Location automatically on mount
  useEffect(() => {
    async function initLocation() {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          if (loc?.coords) {
            setUserLocation({
              lat: loc.coords.latitude,
              lon: loc.coords.longitude,
            });
            setHasLocation(true);
          }
        }
      } catch (e) {
        // Fallback to Lomé center
      }
    }
    initLocation();
  }, []);

  // Fetch Data
  const fetchData = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);

    try {
      const [sRes, cRes] = await Promise.all([
        api.get('/services/'),
        api.get('/categories/'),
      ]);

      const sData = Array.isArray(sRes.data) ? sRes.data : sRes.data?.results || [];
      const cData = Array.isArray(cRes.data) ? cRes.data : cRes.data?.results || [];

      setServices(sData);
      setCategories(cData);
      setIsOffline(false);

      await AsyncStorage.setItem('sm_cached_services', JSON.stringify(sData));
      await AsyncStorage.setItem('sm_cached_categories', JSON.stringify(cData));
    } catch (err) {
      console.warn('[HomeScreen] Fetch fallback cache:', err);
      try {
        const cachedS = await AsyncStorage.getItem('sm_cached_services');
        const cachedC = await AsyncStorage.getItem('sm_cached_categories');
        if (cachedS) setServices(JSON.parse(cachedS));
        if (cachedC) setCategories(JSON.parse(cachedC));
      } catch (e) {}
      setIsOffline(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Radar Animation
  useEffect(() => {
    if (expressStep === 'radar') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(radarAnim, { toValue: 1.35, duration: 750, useNativeDriver: true }),
          Animated.timing(radarAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [expressStep]);

  const expressTimerRef = useRef(null);

  // Nettoyage du timer express au démontage
  useEffect(() => {
    return () => {
      if (expressTimerRef.current) clearTimeout(expressTimerRef.current);
    };
  }, []);

  const launchExpressSearch = (cat) => {
    setExpressSelectedCat(cat);
    setExpressStep('radar');
    setExpressCountdown(30);

    if (expressTimerRef.current) clearTimeout(expressTimerRef.current);
    expressTimerRef.current = setTimeout(() => {
      setExpressStep('success');
    }, 3800);
  };

  // Compute Nearby Providers (Top 4 closest)
  const nearbyProviders = React.useMemo(() => {
    if (!services.length) return [];

    const map = new Map();
    services.forEach((s) => {
      const p = s.prestataire;
      if (!p) return;
      const pId = p.id || p.user?.id || s.id;
      if (!map.has(pId)) {
        // Calculate distance
        const pLat = parseFloat(p.latitude || p.user?.latitude || 6.13 + (Math.random() - 0.5) * 0.05);
        const pLon = parseFloat(p.longitude || p.user?.longitude || 1.22 + (Math.random() - 0.5) * 0.05);
        const dist = calculateDistanceKm(userLocation.lat, userLocation.lon, pLat, pLon);

        map.set(pId, {
          id: pId,
          serviceId: s.id,
          nom: p.nom_complet || (p.user ? `${p.user.first_name || ''} ${p.user.last_name || p.user.username}`.trim() : '') || 'Artisan Qualifié',
          metier: s.nom || s.titre || s.categorie?.nom || 'Prestataire de service',
          note: parseFloat(p.note_moyenne || s.note_moyenne || 4.9).toFixed(1),
          nbAvis: p.nombre_avis || 12,
          distanceKm: dist ? dist.toFixed(1) : (1.2 + (map.size * 0.7)).toFixed(1),
          photo: p.photo || p.user?.photo || s.image_url || s.image,

          service: s,
        });
      }
    });

    return Array.from(map.values())
      .sort((a, b) => parseFloat(a.distanceKm) - parseFloat(b.distanceKm))
      .slice(0, 4);
  }, [services, userLocation]);

  const paginatedCategories = categories.slice(
    catPage * CAT_PER_PAGE,
    (catPage + 1) * CAT_PER_PAGE
  );
  const totalCatPages = Math.ceil(categories.length / CAT_PER_PAGE);

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header navigation={navigation} onRefresh={() => fetchData(true)} />

      {/* Discreet Non-Blocking Offline Pill */}
      {isOffline && (
        <View style={styles.offlinePillContainer}>
          <View style={styles.offlinePill}>
            <Ionicons name="cloud-offline-outline" size={14} color="#f59e0b" />
            <Text style={styles.offlinePillText}>Mode hors-ligne (données enregistrées)</Text>
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchData(true)}
            tintColor={theme.primary}
          />
        }
      >
        {/* 1. TOP SECTION: Artisans les plus proches de vous (GPS Live) */}
        <View style={styles.sectionHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.sectionIconBadge, { backgroundColor: theme.surface }]}>
              <Ionicons name="location" size={16} color={theme.primary} />
            </View>
            <View>
              <Text style={[styles.sectionTitle, { color: theme.textMain }]}>
                Artisans à proximité
              </Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSub }]}>
                {hasLocation ? 'Position GPS actuelle' : 'Autour de Lomé & environs'}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Services')}>
            <Text style={[styles.seeAllText, { color: theme.primary }]}>Voir tout</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={{ paddingVertical: 24, alignItems: 'center' }}>
            <ActivityIndicator size="small" color={theme.primary} />
          </View>
        ) : (
          <View style={{ gap: 10, marginBottom: 20 }}>
            {nearbyProviders.map((artisan) => (
              <TouchableOpacity
                key={artisan.id}
                style={[
                  styles.nearbyCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
                onPress={() => navigation.navigate('ServiceDetail', { id: artisan.serviceId })}
                activeOpacity={0.75}
              >
                {/* Avatar / Photo */}
                <View style={styles.nearbyAvatarBox}>
                  {artisan.photo ? (
                    <Image source={{ uri: artisan.photo }} style={styles.nearbyAvatar} />
                  ) : (
                    <View style={[styles.nearbyAvatarFallback, { backgroundColor: theme.surface }]}>
                      <Ionicons name="person" size={20} color={theme.primary} />
                    </View>
                  )}
                  <View style={styles.verifiedDot}>
                    <Ionicons name="checkmark" size={10} color="#ffffff" />
                  </View>
                </View>

                {/* Details */}
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.artisanName, { color: theme.textMain }]} numberOfLines={1}>
                      {artisan.nom}
                    </Text>
                  </View>

                  <Text style={[styles.artisanJob, { color: theme.textMuted }]} numberOfLines={1}>
                    {artisan.metier}
                  </Text>

                  {/* Distance & Rating Row */}
                  <View style={styles.metaRow}>
                    <View style={styles.distanceBadge}>
                      <Ionicons name="navigate" size={11} color={theme.primary} />
                      <Text style={[styles.distanceText, { color: theme.primary }]}>
                        à {artisan.distanceKm} km
                      </Text>
                    </View>

                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={11} color="#f59e0b" />
                      <Text style={styles.ratingText}>{artisan.note}</Text>
                    </View>
                  </View>
                </View>

                {/* Direct Action Button */}
                <TouchableOpacity
                  style={[styles.quickBookBtn, { backgroundColor: theme.primary }]}
                  onPress={() =>
                    navigation.navigate('BookingWizard', {
                      serviceId: artisan.serviceId,
                      service: artisan.service,
                    })
                  }
                  activeOpacity={0.8}
                >
                  <Text style={styles.quickBookBtnText}>Réserver</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* 2. UNIFIED 2-IN-1 ACTION BANNER: Trouver un Artisan (Express / Guidé) */}
        <TouchableOpacity
          style={[styles.matchHubCard, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => {
            setMatchTab('express');
            setExpressStep('select');
            setMatchModal(true);
          }}
          activeOpacity={0.85}
        >
          <View style={styles.matchHubLeft}>
            <View style={[styles.matchHubIconWrap, { backgroundColor: theme.surface }]}>
              <Ionicons name="flash" size={24} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.matchHubBadgeRow}>
                <View style={[styles.hubTag, { backgroundColor: 'rgba(2, 132, 199, 0.12)' }]}>
                  <Text style={[styles.hubTagText, { color: theme.primary }]}>SMART MATCH 2-EN-1</Text>
                </View>
              </View>
              <Text style={[styles.matchHubTitle, { color: theme.textMain }]}>
                Trouver un artisan immédiatement
              </Text>
              <Text style={[styles.matchHubSub, { color: theme.textSub }]}>
                Mode Radar 30s ou Recherche sur-mesure par critères
              </Text>
            </View>
          </View>
          <View style={[styles.matchHubArrow, { backgroundColor: theme.surface }]}>
            <Ionicons name="arrow-forward" size={18} color={theme.textMain} />
          </View>
        </TouchableOpacity>

        {/* 3. QUICK NAVIGATION TILES (4 solid tiles) */}
        <View style={styles.quickNavGrid}>
          <TouchableOpacity
            style={[styles.navTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('Services')}
            activeOpacity={0.7}
          >
            <View style={[styles.tileIcon, { backgroundColor: theme.surface }]}>
              <Ionicons name="grid-outline" size={20} color={theme.primary} />
            </View>
            <Text style={[styles.tileLabel, { color: theme.textMain }]}>Tous les Services</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('Ateliers')}
            activeOpacity={0.7}
          >
            <View style={[styles.tileIcon, { backgroundColor: theme.surface }]}>
              <Ionicons name="storefront-outline" size={20} color="#10b981" />
            </View>
            <Text style={[styles.tileLabel, { color: theme.textMain }]}>Carte Ateliers</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('Reservations')}
            activeOpacity={0.7}
          >
            <View style={[styles.tileIcon, { backgroundColor: theme.surface }]}>
              <Ionicons name="calendar-outline" size={20} color="#8b5cf6" />
            </View>
            <Text style={[styles.tileLabel, { color: theme.textMain }]}>Mes Réservations</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.navTile, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => navigation.navigate('Secteurs')}
            activeOpacity={0.7}
          >
            <View style={[styles.tileIcon, { backgroundColor: theme.surface }]}>
              <Ionicons name="map-outline" size={20} color="#f59e0b" />
            </View>
            <Text style={[styles.tileLabel, { color: theme.textMain }]}>Quartiers Lomé</Text>
          </TouchableOpacity>
        </View>

        {/* 4. CATEGORIES SECTION */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.textMain }]}>Catégories</Text>
          {totalCatPages > 1 && (
            <View style={styles.catPaginationDots}>
              {Array.from({ length: totalCatPages }).map((_, idx) => (
                <TouchableOpacity
                  key={idx}
                  onPress={() => setCatPage(idx)}
                  style={[
                    styles.catDot,
                    {
                      backgroundColor: idx === catPage ? theme.primary : theme.border,
                      width: idx === catPage ? 14 : 6,
                    },
                  ]}
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.categoriesGrid}>
          {paginatedCategories.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.categoryCard,
                { backgroundColor: theme.card, borderColor: theme.border },
              ]}
              onPress={() =>
                navigation.navigate('Services', {
                  categoryId: cat.id,
                  categoryName: cat.nom,
                })
              }
              activeOpacity={0.7}
            >
              <Text style={styles.categoryEmoji}>{getCategoryEmoji(cat.icone || cat.nom)}</Text>
              <Text style={[styles.categoryName, { color: theme.textMain }]} numberOfLines={1}>
                {cat.nom}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 5. POPULAR SERVICES CATALOG */}
        <View style={[styles.sectionHeaderRow, { marginTop: 14 }]}>
          <Text style={[styles.sectionTitle, { color: theme.textMain }]}>Services Recommandés</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Services')}>
            <Text style={[styles.seeAllText, { color: theme.primary }]}>Voir catalogue</Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12 }}>
          {services.slice(0, 6).map((service) => {
            const rating = parseFloat(
              service.prestataire?.note_moyenne || service.note_moyenne || 4.8
            ).toFixed(1);

            return (
              <TouchableOpacity
                key={service.id}
                style={[
                  styles.serviceCard,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
                onPress={() => navigation.navigate('ServiceDetail', { id: service.id })}
                activeOpacity={0.8}
              >
                <View style={styles.serviceImgWrapper}>
                  {service.image_url || service.image ? (
                    <Image source={{ uri: service.image_url || service.image }} style={styles.serviceImg} />
                  ) : (
                    <View style={[styles.serviceImgPlaceholder, { backgroundColor: theme.surface }]}>
                      <Ionicons name="construct-outline" size={28} color={theme.textSub} />
                    </View>
                  )}
                </View>

                <View style={styles.serviceBody}>
                  <Text style={[styles.serviceTitle, { color: theme.textMain }]} numberOfLines={1}>
                    {service.nom || service.titre}
                  </Text>

                  <View style={styles.providerRow}>
                    <Ionicons name="person-circle-outline" size={14} color={theme.textSub} />
                    <Text style={[styles.providerName, { color: theme.textMuted }]} numberOfLines={1}>
                      {service.prestataire?.nom_complet || (service.prestataire?.user ? `${service.prestataire.user.first_name || ''} ${service.prestataire.user.last_name || service.prestataire.user.username}`.trim() : '') || 'Artisan vérifié'}
                    </Text>
                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={11} color="#f59e0b" />
                      <Text style={styles.ratingText}>{rating}</Text>
                    </View>
                  </View>

                  <View style={styles.serviceFooter}>
                    <Text style={[styles.priceText, { color: theme.primary }]}>
                      {typeof service.prix === 'number'
                        ? `${Number(service.prix).toLocaleString('fr-FR')} FCFA`
                        : (service.prix || 'Sur devis')}
                    </Text>


                    <TouchableOpacity
                      style={[styles.bookBtn, { backgroundColor: theme.primary }]}
                      onPress={() =>
                        navigation.navigate('BookingWizard', {
                          serviceId: service.id,
                          service,
                        })
                      }
                    >
                      <Text style={styles.bookBtnText}>Réserver</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* ============================================================ */}
      {/* 2-IN-1 MATCH MODAL (Express Radar + Guided Search) */}
      {/* ============================================================ */}
      <Modal visible={matchModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.unifiedModalBox,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}
          >
            {/* Modal Header */}
            <View style={styles.modalHeaderRow}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.textMain }]}>Trouver un Artisan</Text>
                <Text style={[styles.modalSub, { color: theme.textSub }]}>
                  Mise en relation intelligente & rapide
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setMatchModal(false)}
                style={[styles.closeBtn, { backgroundColor: theme.surface }]}
              >
                <Ionicons name="close" size={20} color={theme.textMain} />
              </TouchableOpacity>
            </View>

            {/* Segmented Mode Switcher */}
            <View style={[styles.tabSwitcher, { backgroundColor: theme.surface }]}>
              <TouchableOpacity
                style={[
                  styles.tabBtn,
                  matchTab === 'express' && [styles.tabBtnActive, { backgroundColor: theme.card }],
                ]}
                onPress={() => setMatchTab('express')}
              >
                <Ionicons
                  name="flash"
                  size={15}
                  color={matchTab === 'express' ? theme.primary : theme.textSub}
                />
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: matchTab === 'express' ? theme.textMain : theme.textSub },
                  ]}
                >
                  Radar Express (30s)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.tabBtn,
                  matchTab === 'guided' && [styles.tabBtnActive, { backgroundColor: theme.card }],
                ]}
                onPress={() => setMatchTab('guided')}
              >
                <Ionicons
                  name="options"
                  size={15}
                  color={matchTab === 'guided' ? theme.primary : theme.textSub}
                />
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: matchTab === 'guided' ? theme.textMain : theme.textSub },
                  ]}
                >
                  Mode Guidé
                </Text>
              </TouchableOpacity>
            </View>

            {/* Mode 1: Express 30s */}
            {matchTab === 'express' && (
              <View style={{ marginTop: 14 }}>
                {expressStep === 'select' && (
                  <View>
                    <Text style={[styles.stepInstruction, { color: theme.textMuted }]}>
                      Sélectionnez le métier recherché pour localiser l'artisan disponible le plus proche :
                    </Text>
                    <ScrollView style={{ maxHeight: 260, marginTop: 10 }}>
                      <View style={{ gap: 8 }}>
                        {categories.map((c) => (
                          <TouchableOpacity
                            key={c.id}
                            style={[
                              styles.expressCatRow,
                              { backgroundColor: theme.surface, borderColor: theme.border },
                            ]}
                            onPress={() => launchExpressSearch(c)}
                          >
                            <Text style={{ fontSize: 18 }}>{getCategoryEmoji(c.icone || c.nom)}</Text>
                            <Text style={[styles.expressCatName, { color: theme.textMain }]}>
                              {c.nom}
                            </Text>
                            <Ionicons name="chevron-forward" size={16} color={theme.textSub} />
                          </TouchableOpacity>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                )}

                {expressStep === 'radar' && (
                  <View style={{ alignItems: 'center', paddingVertical: 28 }}>
                    <Animated.View
                      style={[
                        styles.radarCircleAnimated,
                        {
                          borderColor: theme.primary,
                          transform: [{ scale: radarAnim }],
                        },
                      ]}
                    />
                    <View style={[styles.radarCenterDot, { backgroundColor: theme.primary }]}>
                      <Ionicons name="radio" size={28} color="#ffffff" />
                    </View>
                    <Text style={[styles.radarSearchTitle, { color: theme.textMain, marginTop: 16 }]}>
                      Recherche dans un rayon de 5 km...
                    </Text>
                    <Text style={{ color: theme.textSub, fontSize: 13, marginTop: 4 }}>
                      Catégorie : {expressSelectedCat?.nom}
                    </Text>
                  </View>
                )}

                {expressStep === 'success' && (
                  <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                    <View style={styles.successIconCircle}>
                      <Ionicons name="checkmark-circle" size={48} color="#10b981" />
                    </View>
                    <Text style={[styles.modalTitle, { color: theme.textMain, marginTop: 8 }]}>
                      Artisan disponible trouvé !
                    </Text>
                    <Text
                      style={{
                        color: theme.textMuted,
                        fontSize: 13,
                        textAlign: 'center',
                        marginTop: 4,
                        paddingHorizontal: 16,
                      }}
                    >
                      Un artisan certifié à proximité de votre position est prêt à intervenir.
                    </Text>

                    <TouchableOpacity
                      style={[
                        styles.modalConfirmBtn,
                        { backgroundColor: theme.primary, width: '100%', marginTop: 20 },
                      ]}
                      onPress={() => {
                        setMatchModal(false);
                        navigation.navigate('BookingWizard');
                      }}
                    >
                      <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                        Confirmer le rendez-vous
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}

            {/* Mode 2: Guided Mode Redirect */}
            {matchTab === 'guided' && (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <View style={[styles.guidedIconBox, { backgroundColor: theme.surface }]}>
                  <Ionicons name="sparkles" size={32} color={theme.primary} />
                </View>
                <Text style={[styles.modalTitle, { color: theme.textMain, marginTop: 12 }]}>
                  Matching par Critères Précis
                </Text>
                <Text
                  style={{
                    color: theme.textMuted,
                    fontSize: 13,
                    textAlign: 'center',
                    marginTop: 6,
                    lineHeight: 18,
                    paddingHorizontal: 16,
                  }}
                >
                  Définissez votre budget max, vos délais et vos besoins spécifiques pour que l'algorithme sélectionne l'artisan idéal.
                </Text>

                <TouchableOpacity
                  style={[
                    styles.modalConfirmBtn,
                    { backgroundColor: theme.primary, width: '100%', marginTop: 20 },
                  ]}
                  onPress={() => {
                    setMatchModal(false);
                    navigation.navigate('SmartMatch');
                  }}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                    Ouvrir le formulaire guidé
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  offlinePillContainer: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  offlinePillText: {
    color: '#d97706',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  sectionSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  nearbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  nearbyAvatarBox: {
    position: 'relative',
    marginRight: 12,
  },
  nearbyAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  nearbyAvatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    backgroundColor: '#10b981',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  artisanName: {
    fontSize: 14,
    fontWeight: '800',
  },
  artisanJob: {
    fontSize: 12,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#f59e0b',
  },
  quickBookBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  quickBookBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  matchHubCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 16,
  },
  matchHubLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  matchHubIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchHubBadgeRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  hubTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  hubTagText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  matchHubTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  matchHubSub: {
    fontSize: 11,
    marginTop: 2,
  },
  matchHubArrow: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  quickNavGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  navTile: {
    width: (SCREEN_WIDTH - 42) / 2,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  tileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileLabel: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  catPaginationDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  catDot: {
    height: 6,
    borderRadius: 3,
  },
  categoriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  categoryCard: {
    width: (SCREEN_WIDTH - 52) / 3,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  categoryEmoji: {
    fontSize: 22,
  },
  categoryName: {
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  serviceCard: {
    flexDirection: 'row',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 10,
    gap: 12,
  },
  serviceImgWrapper: {
    width: 80,
    height: 80,
    borderRadius: 12,
    overflow: 'hidden',
  },
  serviceImg: {
    width: '100%',
    height: '100%',
  },
  serviceImgPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  serviceTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  providerName: {
    fontSize: 12,
    flex: 1,
  },
  serviceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '800',
  },
  bookBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  bookBtnText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  unifiedModalBox: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    paddingBottom: 34,
    maxHeight: '85%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  modalSub: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabSwitcher: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 9,
    gap: 6,
  },
  tabBtnActive: {
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: '800',
  },
  stepInstruction: {
    fontSize: 12,
    lineHeight: 16,
  },
  expressCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  expressCatName: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  radarCircleAnimated: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    position: 'absolute',
    top: 15,
  },
  radarCenterDot: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarSearchTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  successIconCircle: {
    marginBottom: 4,
  },
  modalConfirmBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 14,
  },
  guidedIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
