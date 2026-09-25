import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Modal,
  RefreshControl,
  Dimensions,
  Animated,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Header from '../../components/Header';
import useExpressMatch from '../../hooks/useExpressMatch';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { distanceKm, formatDistance, getCurrentPosition } from '../../utils/geo';
import { nomPrestataire, noteAffichee } from '../../utils/reservation';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import api from '../../api/axios';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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
  const [ateliers, setAteliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);

  // Position GPS réelle de l'utilisateur (null tant qu'elle n'est pas connue)
  const [userLocation, setUserLocation] = useState(null);
  const [gpsDestination, setGpsDestination] = useState(null);

  // 2-in-1 Match Modal (Express & Guidé)
  const [matchModal, setMatchModal] = useState(false);
  const [matchTab, setMatchTab] = useState('express'); // 'express' | 'guided'
  const express = useExpressMatch();
  const radarAnim = useRef(new Animated.Value(1)).current;

  // Category pagination (6 per view)
  const [catPage, setCatPage] = useState(0);
  const CAT_PER_PAGE = 6;

  useEffect(() => {
    getCurrentPosition({ withAddress: true }).then((pos) => pos && setUserLocation(pos));
  }, []);

  // Fetch Data
  const fetchData = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);

    try {
      const [sRes, cRes, aRes] = await Promise.all([
        api.get('/services/'),
        api.get('/categories/'),
        api.get('/ateliers/').catch(() => ({ data: [] })),
      ]);

      const sData = Array.isArray(sRes.data) ? sRes.data : sRes.data?.results || [];
      const cData = Array.isArray(cRes.data) ? cRes.data : cRes.data?.results || [];

      setServices(sData);
      setCategories(cData);
      setAteliers(Array.isArray(aRes.data) ? aRes.data : aRes.data?.results || []);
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
    if (express.step === 'radar') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(radarAnim, { toValue: 1.35, duration: 750, useNativeDriver: true }),
          Animated.timing(radarAnim, { toValue: 1, duration: 750, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
    return undefined;
  }, [express.step]);

  const launchExpressSearch = (cat) => {
    if (!user) {
      setMatchModal(false);
      navigation.navigate('Login');
      return;
    }
    express.launch(cat);
  };

  // Fermer la modale pendant l'attente annule la demande en cours
  const closeMatchModal = () => {
    express.reset();
    setMatchModal(false);
  };

  /* Artisans à proximité : distance RÉELLE calculée depuis la position GPS de
     l'utilisateur et les coordonnées de l'atelier du prestataire. Note et nombre
     d'avis réels (aucune valeur par défaut inventée). */
  const nearbyProviders = React.useMemo(() => {
    if (!services.length) return [];
    const atelierParPrestataire = new Map();
    ateliers.forEach((a) => {
      const pid = a.prestataire?.id;
      if (pid && !atelierParPrestataire.has(pid)) atelierParPrestataire.set(pid, a);
    });

    const map = new Map();
    services.forEach((s) => {
      const p = s.prestataire;
      if (!p?.id) return;
      const entry = map.get(p.id);
      if (entry) {
        entry.nbAvis += s.nb_notes || 0;
        return;
      }
      const atelier = atelierParPrestataire.get(p.id);
      const dist = atelier && userLocation
        ? distanceKm(userLocation.lat, userLocation.lng, atelier.latitude, atelier.longitude)
        : null;
      map.set(p.id, {
        id: p.id,
        serviceId: s.id,
        nom: `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan',
        metier: s.categorie?.nom || s.nom || 'Prestataire de service',
        note: p.note_moyenne ? Number(p.note_moyenne).toFixed(1) : null,
        nbAvis: s.nb_notes || 0,
        distanceKm: dist,
        ville: p.ville || '',
        photo: p.photo_url || s.image_url,
        verifie: p.statut_verification === 'verifie',
        atelier: atelier || null,
        service: s,
      });
    });

    return Array.from(map.values())
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
      .slice(0, 4);
  }, [services, ateliers, userLocation]);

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
                {userLocation ? (userLocation.ville ? `Autour de vous · ${userLocation.ville}` : 'Autour de votre position') : 'Activez la localisation pour voir les distances'}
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
                  {artisan.verifie && (
                    <View style={styles.verifiedDot}>
                      <Ionicons name="checkmark" size={10} color="#ffffff" />
                    </View>
                  )}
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
                    {artisan.distanceKm != null ? (
                      <View style={styles.distanceBadge}>
                        <Ionicons name="navigate" size={11} color={theme.primary} />
                        <Text style={[styles.distanceText, { color: theme.primary }]}>
                          à {formatDistance(artisan.distanceKm)}
                        </Text>
                      </View>
                    ) : !!artisan.ville && (
                      <View style={styles.distanceBadge}>
                        <Ionicons name="location-outline" size={11} color={theme.textSub} />
                        <Text style={[styles.distanceText, { color: theme.textSub }]}>{artisan.ville}</Text>
                      </View>
                    )}

                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={11} color="#f59e0b" />
                      <Text style={styles.ratingText}>
                        {artisan.note ? `${artisan.note} (${artisan.nbAvis})` : 'Nouveau'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Itinéraire GPS en direct dans l'app (si l'atelier est géolocalisé) */}
                {!!artisan.atelier?.latitude && !!artisan.atelier?.longitude && (
                  <TouchableOpacity
                    style={[styles.gpsQuickBtn, { borderColor: '#10b981' }]}
                    onPress={() =>
                      setGpsDestination({
                        latitude: artisan.atelier.latitude,
                        longitude: artisan.atelier.longitude,
                        nom: artisan.atelier.nom || artisan.nom,
                        adresse: artisan.atelier.adresse,
                        telephone: artisan.atelier.telephone,
                      })
                    }
                    accessibilityLabel={`Itinéraire vers ${artisan.nom}`}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="navigate" size={16} color="#10b981" />
                  </TouchableOpacity>
                )}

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
            express.reset();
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
              <Ionicons name="apps-outline" size={20} color="#f59e0b" />
            </View>
            <Text style={[styles.tileLabel, { color: theme.textMain }]}>Secteurs d'activité</Text>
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
            const rating = noteAffichee(service.note_avg || service.prestataire?.note_moyenne);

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
                      {nomPrestataire(service.prestataire)}
                    </Text>
                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={11} color="#f59e0b" />
                      <Text style={styles.ratingText}>{rating || 'Nouveau'}</Text>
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
      <Modal visible={matchModal} transparent animationType="slide" onRequestClose={closeMatchModal}>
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
                onPress={closeMatchModal}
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
                {express.step === 'select' && (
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

                {express.step === 'radar' && (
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
                      {express.loadingText || 'Recherche en cours...'}
                    </Text>
                    <Text style={{ color: theme.textSub, fontSize: 13, marginTop: 4 }}>
                      Catégorie : {express.category?.nom}
                    </Text>
                  </View>
                )}

                {express.step === 'waiting' && (
                  <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                    <View style={[styles.radarCenterDot, { backgroundColor: '#f59e0b' }]}>
                      <Text style={{ color: '#ffffff', fontSize: 22, fontWeight: '900' }}>{express.countdown}</Text>
                    </View>
                    <Text style={[styles.radarSearchTitle, { color: theme.textMain, marginTop: 16 }]}>
                      En attente de confirmation…
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4, textAlign: 'center' }}>
                      {express.currentMatch?.prestataire || 'Artisan'} —{' '}
                      {express.currentMatch?.nom}
                      {express.currentMatch?.distance != null
                        ? ` (${Number(express.currentMatch.distance).toFixed(1)} km)`
                        : ''}
                    </Text>
                    <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 6 }}>
                      Prestataire {express.currentIdx + 1} / {express.matches.length}
                    </Text>
                  </View>
                )}

                {express.step === 'failure' && (
                  <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                    <Ionicons name="sad-outline" size={48} color="#ef4444" />
                    <Text style={[styles.modalTitle, { color: theme.textMain, marginTop: 8 }]}>
                      Aucun artisan disponible
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 4, paddingHorizontal: 16 }}>
                      {express.error}
                    </Text>
                    <TouchableOpacity
                      style={[styles.modalConfirmBtn, { backgroundColor: theme.primary, width: '100%', marginTop: 20 }]}
                      onPress={() => express.reset()}
                    >
                      <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>Réessayer</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {express.step === 'success' && (
                  <View style={{ alignItems: 'center', paddingVertical: 20 }}>
                    <View style={styles.successIconCircle}>
                      <Ionicons name="checkmark-circle" size={48} color="#10b981" />
                    </View>
                    <Text style={[styles.modalTitle, { color: theme.textMain, marginTop: 8 }]}>
                      Artisan confirmé !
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
                      {express.currentMatch?.prestataire || 'Un artisan'} a accepté votre demande express et
                      arrive à votre position. Vous pouvez discuter avec lui dès maintenant.
                    </Text>

                    <TouchableOpacity
                      style={[
                        styles.modalConfirmBtn,
                        { backgroundColor: theme.primary, width: '100%', marginTop: 20 },
                      ]}
                      onPress={() => {
                        const id = express.bookingId;
                        setMatchModal(false);
                        express.reset();
                        navigation.navigate('Chat', { reservationId: id });
                      }}
                    >
                      <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 15 }}>
                        Contacter l'artisan
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ marginTop: 12 }}
                      onPress={() => {
                        setMatchModal(false);
                        express.reset();
                        navigation.navigate('Reservations');
                      }}
                    >
                      <Text style={{ color: theme.primary, fontWeight: '700' }}>Voir mes réservations</Text>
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
      <GPSNavigationModal destination={gpsDestination} onClose={() => setGpsDestination(null)} />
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
  gpsQuickBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: 'rgba(16,185,129,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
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
