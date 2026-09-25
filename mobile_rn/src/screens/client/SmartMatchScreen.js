import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import useExpressMatch from '../../hooks/useExpressMatch';
import { getCurrentPosition, formatDistance } from '../../utils/geo';
import api from '../../api/axios';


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

export default function SmartMatchScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const { user } = useAuth();

  // Mode Selection: 'express' | 'guided'
  const [activeTab, setActiveTab] = useState('express');

  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [distanceMax, setDistanceMax] = useState(25);
  const [nlpQuery, setNlpQuery] = useState('');

  // Radar Express réel (même moteur que l'accueil)
  const express = useExpressMatch();
  const radarAnim = useRef(new Animated.Value(1)).current;

  // Guided Match State
  const [mieuxNote, setMieuxNote] = useState(false);
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState(null);
  const [matchMessage, setMatchMessage] = useState('');
  const [horsRayon, setHorsRayon] = useState(false);
  const [nlpFilters, setNlpFilters] = useState(null);

  useEffect(() => {
    api.get('/categories/')
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : res.data?.results || []))
      .catch((err) => console.warn('[SmartMatch] Cat error:', err));
  }, []);

  // Radar Animation Loop
  useEffect(() => {
    if (express.step === 'radar' || express.step === 'waiting') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(radarAnim, { toValue: 1.4, duration: 800, useNativeDriver: true }),
          Animated.timing(radarAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
    return undefined;
  }, [express.step]);

  const handleLaunchExpress = (cat) => {
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    express.launch(cat);
  };

  const handleLaunchGuidedMatch = async () => {
    if (!selectedCat && !nlpQuery.trim()) {
      showToast('Veuillez sélectionner une catégorie ou décrire votre besoin', 'warning');
      return;
    }

    setLoading(true);
    setMatches(null);
    setMatchMessage('');
    setHorsRayon(false);
    setNlpFilters(null);

    // Distances calculées depuis la position RÉELLE du client
    const pos = await getCurrentPosition();
    if (!pos) {
      setLoading(false);
      showToast('Activez la localisation pour trouver les artisans les plus proches.', 'warning');
      return;
    }

    try {
      let res;
      if (nlpQuery.trim()) {
        res = await api.post('/smart-match/nlp_match/', { query: nlpQuery.trim(), lat: pos.lat, lon: pos.lng });
        setNlpFilters(res.data?.filters || null);
      } else {
        res = await api.post('/smart-match/match/', {
          lat: pos.lat,
          lon: pos.lng,
          categories: selectedCat ? [selectedCat] : [],
          distance_max: parseFloat(distanceMax),
          mieux_note: mieuxNote,
        });
      }
      setMatches(res.data?.top_matches || []);
      setMatchMessage(res.data?.message || '');
      setHorsRayon(!!res.data?.hors_rayon);
    } catch (err) {
      setMatches(null);
      showToast(
        err.response?.data?.error || err.response?.data?.message || 'Erreur de connexion. Vérifiez votre réseau.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Trouver un Artisan"
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Unified Mode Switcher Tab Bar */}
        <View style={[styles.tabBar, { backgroundColor: theme.surface }]}>
          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === 'express' && [styles.tabBtnActive, { backgroundColor: theme.card }],
            ]}
            onPress={() => setActiveTab('express')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="flash"
              size={16}
              color={activeTab === 'express' ? theme.primary : theme.textSub}
            />
            <Text
              style={[
                styles.tabBtnText,
                { color: activeTab === 'express' ? theme.textMain : theme.textSub },
              ]}
            >
              Radar Express (30s)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === 'guided' && [styles.tabBtnActive, { backgroundColor: theme.card }],
            ]}
            onPress={() => setActiveTab('guided')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="options"
              size={16}
              color={activeTab === 'guided' ? theme.primary : theme.textSub}
            />
            <Text
              style={[
                styles.tabBtnText,
                { color: activeTab === 'guided' ? theme.textMain : theme.textSub },
              ]}
            >
              Recherche Guidée
            </Text>
          </TouchableOpacity>
        </View>

        {/* ============================================================ */}
        {/* TAB 1: RADAR EXPRESS */}
        {/* ============================================================ */}
        {activeTab === 'express' && (
          <View style={{ marginTop: 16 }}>
            {express.step === 'select' && (
              <View>
                <View style={[styles.heroCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  <View style={[styles.heroIconBox, { backgroundColor: theme.surface }]}>
                    <Ionicons name="locate" size={24} color={theme.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.heroTitle, { color: theme.textMain }]}>
                      Affectation automatique ultra-rapide
                    </Text>
                    <Text style={[styles.heroSub, { color: theme.textSub }]}>
                      Choisissez la spécialité : une demande urgente est envoyée à l'artisan le plus proche. Sans réponse sous 30 s, elle passe automatiquement au suivant.
                    </Text>
                  </View>
                </View>

                <Text style={[styles.sectionHeading, { color: theme.textMain, marginTop: 18 }]}>
                  Choisissez le métier :
                </Text>

                <View style={{ gap: 10, marginTop: 10 }}>
                  {categories.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.catRowBtn,
                        { backgroundColor: theme.card, borderColor: theme.border },
                      ]}
                      onPress={() => handleLaunchExpress(c)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.catRowIcon, { backgroundColor: theme.surface }]}>
                        <Text style={{ fontSize: 20 }}>{getCategoryEmoji(c.icone || c.nom)}</Text>
                      </View>
                      <Text style={[styles.catRowName, { color: theme.textMain }]}>{c.nom}</Text>
                      <View style={[styles.catRowArrow, { backgroundColor: theme.surface }]}>
                        <Ionicons name="arrow-forward" size={16} color={theme.primary} />
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {(express.step === 'radar' || express.step === 'waiting') && (
              <View style={[styles.radarContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Animated.View
                  style={[
                    styles.radarPulse,
                    {
                      borderColor: express.step === 'waiting' ? '#f59e0b' : theme.primary,
                      transform: [{ scale: radarAnim }],
                    },
                  ]}
                />
                <View
                  style={[
                    styles.radarCenterCircle,
                    { backgroundColor: express.step === 'waiting' ? '#f59e0b' : theme.primary },
                  ]}
                >
                  {express.step === 'waiting' ? (
                    <Text style={{ color: '#ffffff', fontSize: 26, fontWeight: '900' }}>{express.countdown}</Text>
                  ) : (
                    <Ionicons name="radio" size={36} color="#ffffff" />
                  )}
                </View>
                <Text style={[styles.radarTitle, { color: theme.textMain, marginTop: 24 }]}>
                  {express.step === 'waiting' ? 'En attente de confirmation…' : express.loadingText}
                </Text>
                <Text style={[styles.radarSubText, { color: theme.textSub }]}>
                  {express.step === 'waiting' && express.currentMatch
                    ? `${express.currentMatch.prestataire} · ${express.currentMatch.nom} · ${formatDistance(express.currentMatch.distance)}`
                    : `Métier : ${express.category?.nom || ''}`}
                </Text>
                {express.step === 'waiting' && (
                  <>
                    <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 6 }}>
                      Artisan {express.currentIdx + 1} / {express.matches.length}
                    </Text>
                    <TouchableOpacity
                      style={[styles.btnOutline, { borderColor: theme.border, marginTop: 16, paddingHorizontal: 20 }]}
                      onPress={express.reset}
                    >
                      <Text style={{ color: theme.textMuted, fontWeight: '700' }}>Annuler la demande</Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            )}

            {express.step === 'success' && (
              <View style={[styles.resultCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.successIconBox}>
                  <Ionicons name="checkmark-circle" size={54} color="#10b981" />
                </View>
                <Text style={[styles.resultTitle, { color: theme.textMain }]}>Artisan confirmé !</Text>
                <View style={[styles.matchedProviderBox, { backgroundColor: theme.surface }]}>
                  <Text style={[styles.matchedName, { color: theme.textMain }]}>{express.currentMatch?.prestataire}</Text>
                  <Text style={{ color: theme.textSub, fontSize: 13, marginTop: 2 }}>
                    {express.currentMatch?.nom} • 📍 {formatDistance(express.currentMatch?.distance)}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 20 }}>
                  <TouchableOpacity
                    style={[styles.btnOutline, { borderColor: theme.border, flex: 1 }]}
                    onPress={() => {
                      express.reset();
                      navigation.navigate('Reservations');
                    }}
                  >
                    <Text style={{ color: theme.textMuted, fontWeight: '700' }}>Mes réservations</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btnPrimary, { backgroundColor: theme.primary, flex: 1.5 }]}
                    onPress={() => {
                      const id = express.bookingId;
                      express.reset();
                      navigation.navigate('Chat', { reservationId: id });
                    }}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: '800' }}>Contacter l'artisan</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {express.step === 'failure' && (
              <View style={[styles.resultCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Ionicons name="sad-outline" size={50} color="#ef4444" />
                <Text style={[styles.resultTitle, { color: theme.textMain }]}>Aucun artisan disponible</Text>
                <Text style={{ color: theme.textMuted, fontSize: 13, textAlign: 'center', marginTop: 6 }}>{express.error}</Text>
                <TouchableOpacity
                  style={[styles.btnPrimary, { backgroundColor: theme.primary, marginTop: 20, alignSelf: 'stretch' }]}
                  onPress={express.reset}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '800' }}>Réessayer</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* ============================================================ */}
        {/* TAB 2: RECHERCHE GUIDÉE */}
        {/* ============================================================ */}
        {activeTab === 'guided' && (
          <View style={{ marginTop: 16 }}>
            {/* NLP Free text query */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>
                Décrivez votre besoin en quelques mots
              </Text>
              <TextInput
                style={[
                  styles.nlpInput,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Ex: Réparation chauffe-eau électrique à Agoè, besoin aujourd'hui..."
                placeholderTextColor={theme.textSub}
                multiline
                numberOfLines={3}
                value={nlpQuery}
                onChangeText={setNlpQuery}
              />
            </View>

            {/* Category selector */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Ou sélectionnez une catégorie</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {categories.map((c) => {
                    const isSelected = String(selectedCat) === String(c.id);
                    return (
                      <TouchableOpacity
                        key={c.id}
                        style={[
                          styles.catChip,
                          { backgroundColor: theme.surface, borderColor: theme.border },
                          isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                        ]}
                        onPress={() => setSelectedCat(isSelected ? '' : c.id)}
                      >
                        <Text
                          style={[
                            styles.catChipText,
                            { color: theme.textMain },
                            isSelected && { color: '#ffffff', fontWeight: '800' },
                          ]}
                        >
                          {c.nom}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {/* Distance Range */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14 }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Rayon maximal de recherche</Text>
              <View style={styles.distanceRow}>
                {[5, 10, 25, 50].map((d) => (
                  <TouchableOpacity
                    key={d}
                    style={[
                      styles.distancePill,
                      { backgroundColor: theme.surface, borderColor: theme.border },
                      distanceMax === d && { backgroundColor: theme.primary, borderColor: theme.primary },
                    ]}
                    onPress={() => setDistanceMax(d)}
                  >
                    <Text
                      style={[
                        styles.distanceText,
                        { color: theme.textMain },
                        distanceMax === d && { color: '#ffffff', fontWeight: '800' },
                      ]}
                    >
                      {d} km
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Priorité à la note (paramètre mieux_note du backend) */}
            <TouchableOpacity
              style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }]}
              onPress={() => setMieuxNote((v) => !v)}
              activeOpacity={0.8}
            >
              <Ionicons name={mieuxNote ? 'checkbox' : 'square-outline'} size={20} color={mieuxNote ? theme.primary : theme.textSub} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: theme.textMain }]}>Privilégier les mieux notés</Text>
                <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2 }}>
                  La note compte davantage que la distance dans le classement.
                </Text>
              </View>
            </TouchableOpacity>

            {/* Match Action Button */}
            <TouchableOpacity
              style={[styles.btnPrimary, { backgroundColor: theme.primary, marginTop: 20, paddingVertical: 14 }]}
              onPress={handleLaunchGuidedMatch}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="sparkles" size={18} color="#ffffff" />
                  <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '800' }}>
                    Trouver les artisans correspondants
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {/* Guided Results List */}
            {matches && (
              <View style={{ marginTop: 24 }}>
                <Text style={[styles.resultsHeader, { color: theme.textMain }]}>
                  {matches.length} Artisan{matches.length > 1 ? 's' : ''} trouvé{matches.length > 1 ? 's' : ''}
                </Text>

                {!!nlpFilters && (
                  <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 4 }}>
                    Compris :{' '}
                    {[
                      nlpFilters.categories?.length ? nlpFilters.categories.join(', ') : null,
                      nlpFilters.budget_max ? `budget ≤ ${Number(nlpFilters.budget_max).toLocaleString('fr-FR')} F` : null,
                      nlpFilters.distance_max ? `≤ ${nlpFilters.distance_max} km` : null,
                      nlpFilters.mieux_note ? 'mieux notés' : null,
                      nlpFilters.disponibilite ? 'disponibles maintenant' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'recherche générale'}
                  </Text>
                )}

                {horsRayon && matches.length > 0 && (
                  <View style={[styles.card, { backgroundColor: 'rgba(245,158,11,0.1)', borderColor: 'rgba(245,158,11,0.3)', marginTop: 10 }]}>
                    <Text style={{ color: '#f59e0b', fontSize: 12, fontWeight: '700' }}>
                      Aucun artisan dans le rayon choisi : voici les plus proches disponibles.
                    </Text>
                  </View>
                )}

                {matches.length === 0 ? (
                  <View
                    style={[
                      styles.card,
                      {
                        backgroundColor: theme.card,
                        borderColor: theme.border,
                        alignItems: 'center',
                        padding: 24,
                        marginTop: 10,
                      },
                    ]}
                  >
                    <Ionicons name="search-outline" size={40} color={theme.textSub} />
                    <Text style={[styles.cardTitle, { color: theme.textMain, marginTop: 10 }]}>
                      Aucun artisan correspondant
                    </Text>
                    <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4, textAlign: 'center' }}>
                      {matchMessage || 'Élargissez le rayon ou choisissez une autre catégorie.'}
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 12, marginTop: 12 }}>
                    {matches.map((item, idx) => {
                      // Format backend top_matches : service_id, nom, prestataire (nom), similarity, distance, note_moyenne
                      const score = Math.min(100, Math.max(0, Math.round((item.similarity || 0) * 100)));
                      const providerName = typeof item.prestataire === 'string' ? item.prestataire : 'Artisan Expert';

                      return (
                        <View
                          key={item.service_id || idx}
                          style={[styles.matchCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                        >
                          <View style={styles.matchCardTop}>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.matchServiceTitle, { color: theme.textMain }]} numberOfLines={1}>
                                {item.nom || item.titre || item.specialite || 'Service sur-mesure'}
                              </Text>
                              <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
                                {providerName}
                                {item.distance != null ? ` • 📍 ${formatDistance(Number(item.distance))}` : ''}
                                {item.note_moyenne > 0 ? ` • ★ ${Number(item.note_moyenne).toFixed(1)}` : ''}
                              </Text>
                            </View>
                            <View style={[styles.scoreBadge, { backgroundColor: theme.surface }]}>
                              <Text style={[styles.scoreText, { color: theme.primary }]}>{score}%</Text>
                            </View>
                          </View>

                          <View style={[styles.matchCardFooter, { borderTopColor: theme.border }]}>
                            <Text style={[styles.priceText, { color: theme.primary }]}>
                              {typeof item.prix === 'number' ? `${item.prix.toLocaleString('fr-FR')} FCFA` : (item.prix || 'Sur devis')}
                            </Text>
                            <TouchableOpacity
                              style={[styles.bookBtn, { backgroundColor: theme.primary }]}
                              onPress={() => navigation.navigate('BookingWizard', { serviceId: item.service_id })}
                            >
                              <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 12 }}>Réserver</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  tabBtnActive: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  heroIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  heroSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '800',
  },
  catRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  catRowIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catRowName: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  catRowArrow: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    borderRadius: 20,
    borderWidth: 1,
  },
  radarPulse: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
  },
  radarCenterCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  radarSubText: {
    fontSize: 12,
    marginTop: 4,
  },
  resultCard: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
  },
  successIconBox: {
    marginBottom: 8,
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  matchedProviderBox: {
    width: '100%',
    padding: 14,
    borderRadius: 12,
    marginTop: 14,
    alignItems: 'center',
  },
  matchedName: {
    fontSize: 14,
    fontWeight: '800',
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  nlpInput: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    marginTop: 10,
    textAlignVertical: 'top',
    height: 76,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  distanceRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  distancePill: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
  },
  btnPrimary: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
  },
  btnOutline: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  resultsHeader: {
    fontSize: 16,
    fontWeight: '800',
  },
  matchCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  matchCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  matchServiceTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  scoreBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scoreText: {
    fontSize: 11,
    fontWeight: '800',
  },
  matchCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    marginTop: 10,
    paddingTop: 8,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '800',
  },
  bookBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
});
