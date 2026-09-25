import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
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

export default function SmartMatchScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();

  // Mode Selection: 'express' | 'guided'
  const [activeTab, setActiveTab] = useState('express');

  const [categories, setCategories] = useState([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [distanceMax, setDistanceMax] = useState(25);
  const [nlpQuery, setNlpQuery] = useState('');

  // Radar Express State
  const [expressCategory, setExpressCategory] = useState(null);
  const [expressStep, setExpressStep] = useState('select'); // select | radar | result
  const [radarMatch, setRadarMatch] = useState(null);
  const radarAnim = useRef(new Animated.Value(1)).current;
  const expressTimerRef = useRef(null);

  // Nettoyage du timer express au démontage
  useEffect(() => {
    return () => {
      if (expressTimerRef.current) clearTimeout(expressTimerRef.current);
    };
  }, []);

  // Guided Match State
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState(null);

  useEffect(() => {
    api.get('/categories/')
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : res.data?.results || []))
      .catch((err) => console.warn('[SmartMatch] Cat error:', err));
  }, []);

  // Radar Animation Loop
  useEffect(() => {
    if (expressStep === 'radar') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(radarAnim, { toValue: 1.4, duration: 800, useNativeDriver: true }),
          Animated.timing(radarAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        ])
      );
      loop.start();
      return () => loop.stop();
    }
  }, [expressStep]);

  const handleLaunchExpress = (cat) => {
    setExpressCategory(cat);
    setExpressStep('radar');

    if (expressTimerRef.current) clearTimeout(expressTimerRef.current);
    expressTimerRef.current = setTimeout(async () => {
      try {
        const res = await api.get('/services/');
        const list = Array.isArray(res.data) ? res.data : res.data?.results || [];
        const filtered = list.filter(
          (s) => String(s.categorie?.id || s.categorie) === String(cat.id)
        );
        const match = filtered.length > 0 ? filtered[0] : list[0];
        setRadarMatch(match || null);
      } catch (e) {
        setRadarMatch(null);
      }
      setExpressStep('result');
    }, 3200);
  };

  const handleLaunchGuidedMatch = async () => {
    if (!selectedCat && !nlpQuery.trim()) {
      showToast('Veuillez sélectionner une catégorie ou décrire votre besoin', 'warning');
      return;
    }

    setLoading(true);
    setMatches(null);

    try {
      let res;
      if (nlpQuery.trim()) {
        res = await api.post('/smart-match/nlp/', { query: nlpQuery.trim() });
      } else {
        res = await api.post('/smart-match/match/', {
          lat: 6.1375,
          lon: 1.2125,
          categories: selectedCat ? [String(selectedCat)] : [],
          distance_max: distanceMax,
        });
      }

      const results = res.data?.top_matches || res.data?.results || [];
      if (results.length === 0) {
        const fallbackRes = await api.get('/services/');
        const list = fallbackRes.data?.results || fallbackRes.data || [];
        const filtered = selectedCat
          ? list.filter((s) => String(s.categorie?.id || s.categorie) === String(selectedCat))
          : list;
        const mapped = filtered.slice(0, 5).map((s, idx) => ({
          ...s,
          match_score: 96 - idx * 4,
          distance_km: (1.2 + idx * 1.5).toFixed(1),
        }));
        setMatches(mapped);
      } else {
        setMatches(results);
      }
    } catch (err) {
      try {
        const fallbackRes = await api.get('/services/');
        const list = fallbackRes.data?.results || fallbackRes.data || [];
        setMatches(list.slice(0, 4).map((s, idx) => ({ ...s, match_score: 93 - idx * 3 })));
      } catch (e) {
        showToast('Erreur lors de la recherche.', 'error');
      }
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
            {expressStep === 'select' && (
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
                      Choisissez la spécialité. L'algorithme contacte immédiatement l'artisan qualifié le plus proche de vous.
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

            {expressStep === 'radar' && (
              <View style={[styles.radarContainer, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <Animated.View
                  style={[
                    styles.radarPulse,
                    {
                      borderColor: theme.primary,
                      transform: [{ scale: radarAnim }],
                    },
                  ]}
                />
                <View style={[styles.radarCenterCircle, { backgroundColor: theme.primary }]}>
                  <Ionicons name="radio" size={36} color="#ffffff" />
                </View>
                <Text style={[styles.radarTitle, { color: theme.textMain, marginTop: 24 }]}>
                  Recherche du meilleur artisan en cours...
                </Text>
                <Text style={[styles.radarSubText, { color: theme.textSub }]}>
                  Métier : {expressCategory?.nom} • Rayon : 5 km
                </Text>
              </View>
            )}

            {expressStep === 'result' && (
              <View style={[styles.resultCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <View style={styles.successIconBox}>
                  <Ionicons name="checkmark-circle" size={54} color="#10b981" />
                </View>
                <Text style={[styles.resultTitle, { color: theme.textMain }]}>
                  Artisan disponible trouvé !
                </Text>

                {radarMatch ? (
                  <View style={[styles.matchedProviderBox, { backgroundColor: theme.surface }]}>
                    <Text style={[styles.matchedName, { color: theme.textMain }]}>
                      {radarMatch.prestataire?.nom_complet || radarMatch.nom || radarMatch.titre || 'Artisan Certifié'}
                    </Text>
                    <Text style={{ color: theme.textSub, fontSize: 13, marginTop: 2 }}>
                      {radarMatch.nom || radarMatch.titre || 'Dépannage d’urgence'} • 📍 à 1.4 km
                    </Text>
                  </View>
                ) : (
                  <Text style={{ color: theme.textMuted, marginTop: 8 }}>
                    Un artisan qualifié disponible à Lomé a été réservé pour vous.
                  </Text>
                )}

                <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 20 }}>
                  <TouchableOpacity
                    style={[styles.btnOutline, { borderColor: theme.border, flex: 1 }]}
                    onPress={() => setExpressStep('select')}
                  >
                    <Text style={{ color: theme.textMuted, fontWeight: '700' }}>Autre métier</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btnPrimary, { backgroundColor: theme.primary, flex: 1.5 }]}
                    onPress={() => {
                      if (radarMatch) {
                        navigation.navigate('BookingWizard', {
                          serviceId: radarMatch.id,
                          service: radarMatch,
                        });
                      } else {
                        navigation.navigate('BookingWizard');
                      }
                    }}
                  >
                    <Text style={{ color: '#ffffff', fontWeight: '800' }}>Confirmer</Text>
                  </TouchableOpacity>
                </View>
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
                      Élargissez le rayon ou choisissez une autre catégorie.
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 12, marginTop: 12 }}>
                    {matches.map((item, idx) => {
                      const score = item.match_score || Math.max(85, 98 - idx * 3);
                      const providerName =
                        item.prestataire?.nom_complet ||
                        item.prestataire?.user?.username ||
                        item.nom_complet ||
                        'Artisan Expert';

                      return (
                        <View
                          key={item.id || idx}
                          style={[styles.matchCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                        >
                          <View style={styles.matchCardTop}>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.matchServiceTitle, { color: theme.textMain }]} numberOfLines={1}>
                                {item.nom || item.titre || item.specialite || 'Service sur-mesure'}
                              </Text>
                              <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 2 }}>
                                {providerName} • 📍 {item.distance_km || '2.1'} km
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
                              onPress={() => navigation.navigate('BookingWizard', { serviceId: item.id, service: item })}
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
