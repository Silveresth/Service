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

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ServicesScreen({ navigation, route }) {
  const { theme } = useTheme();

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(route.params?.categoryId || 'all');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  useEffect(() => {
    if (route.params?.categoryId) {
      setActiveCategory(route.params.categoryId);
    }
  }, [route.params?.categoryId]);

  const prestataireId = route.params?.prestataireId;

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        api.get('/categories/'),
        // Filtre serveur sur un prestataire (depuis la liste des ateliers)
        api.get('/services/', { params: prestataireId ? { prestataire: prestataireId } : {} }),
      ]);
      setCategories(Array.isArray(cRes.data) ? cRes.data : []);
      const sList = sRes.data?.results || sRes.data || [];
      setServices(Array.isArray(sList) ? sList : []);
    } catch (err) {
      console.warn('[ServicesScreen] Error fetching services:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={route.params?.prestataireNom ? `Services · ${route.params.prestataireNom}` : 'Services'}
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
              placeholder="Rechercher un service, artisan..."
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
              style={[
                styles.viewBtn,
                viewMode === 'grid' && { backgroundColor: theme.primary },
              ]}
              onPress={() => setViewMode('grid')}
            >
              <Ionicons
                name="grid"
                size={16}
                color={viewMode === 'grid' ? '#ffffff' : theme.textSub}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.viewBtn,
                viewMode === 'list' && { backgroundColor: theme.primary },
              ]}
              onPress={() => setViewMode('list')}
            >
              <Ionicons
                name="list"
                size={16}
                color={viewMode === 'list' ? '#ffffff' : theme.textSub}
              />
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
              Tous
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
                  {c.nom}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Count & Reset filter */}
        <View style={styles.countRow}>
          <Text style={[styles.countText, { color: theme.textMain }]}>
            {loading
              ? 'Chargement…'
              : `${filteredServices.length} prestation${filteredServices.length > 1 ? 's' : ''}`}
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
              <Text style={styles.clearBtnText}>Effacer filtres</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Loading Spinner */}
        {loading && (
          <SkeletonList count={4} lines={2} media />
        )}

        {/* Empty State */}
        {!loading && filteredServices.length === 0 && (
          <View style={styles.emptyContainer}>
            <Text style={{ fontSize: 44, marginBottom: 10 }}>🔍</Text>
            <Text style={[styles.emptyTitle, { color: theme.textMain }]}>Aucun résultat</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4 }}>
              Essayez avec un autre mot-clé ou catégorie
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
                        <Text style={styles.badgeText}>PRESTIGE</Text>
                      </View>
                    )}
                    {plan === 'pro' && (
                      <View style={[styles.badge, { backgroundColor: '#10b981' }]}>
                        <Text style={styles.badgeText}>PRO</Text>
                      </View>
                    )}
                  </View>

                  <Text style={[styles.gridTitle, { color: theme.textMain }]} numberOfLines={1}>
                    {svc.nom || svc.titre}
                  </Text>

                  <Text style={[styles.gridProvider, { color: theme.textMuted }]} numberOfLines={1}>
                    {nomPrestataire(svc.prestataire)}
                  </Text>

                  <View style={styles.gridFooter}>
                    <Text style={[styles.gridPrice, { color: theme.primary }]}>
                      {typeof svc.prix === 'number' ? `${Number(svc.prix).toLocaleString('fr-FR')} F` : (svc.prix || 'Devis')}
                    </Text>
                    <View style={styles.gridRating}>
                      <Ionicons name="star" size={11} color="#f59e0b" />
                      <Text style={styles.gridRatingText}>{rating || 'Nouveau'}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* LIST VIEW */}
        {!loading && filteredServices.length > 0 && viewMode === 'list' && (
          <View style={styles.listContainer}>
            {filteredServices.map((svc) => {
              const rating = noteAffichee(svc.note_avg || svc.prestataire?.note_moyenne);

              return (
                <TouchableOpacity
                  key={svc.id}
                  style={[
                    styles.listCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ]}
                  onPress={() => navigation.navigate('ServiceDetail', { id: svc.id })}
                  activeOpacity={0.8}
                >
                  <View style={styles.listImgWrap}>
                    {svc.image_url || svc.image ? (
                      <Image source={{ uri: svc.image_url || svc.image }} style={styles.listImg} />
                    ) : (
                      <View style={[styles.gridImgPlaceholder, { backgroundColor: theme.surface }]}>
                        <Ionicons name="construct-outline" size={24} color={theme.textSub} />
                      </View>
                    )}
                  </View>

                  <View style={styles.listBody}>
                    <Text style={[styles.listTitle, { color: theme.textMain }]} numberOfLines={1}>
                      {svc.nom || svc.titre}
                    </Text>
                    <Text style={[styles.listProvider, { color: theme.textMuted }]} numberOfLines={1}>
                      {nomPrestataire(svc.prestataire)}
                    </Text>
                    <View style={styles.listFooter}>
                      <Text style={[styles.listPrice, { color: theme.primary }]}>
                        {typeof svc.prix === 'number' ? `${Number(svc.prix).toLocaleString('fr-FR')} FCFA` : (svc.prix || 'Sur devis')}
                      </Text>
                      <View style={styles.gridRating}>
                        <Ionicons name="star" size={12} color="#f59e0b" />
                        <Text style={styles.gridRatingText}>{rating || 'Nouveau'}</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

      </ScrollView>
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
    gap: 12,
  },
  listCard: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  listImgWrap: {
    width: 76,
    height: 76,
    borderRadius: 14,
    overflow: 'hidden',
  },
  listImg: {
    width: '100%',
    height: '100%',
  },
  listBody: {
    flex: 1,
    justifyContent: 'center',
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  listProvider: {
    fontSize: 12,
    marginBottom: 8,
  },
  listFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listPrice: {
    fontSize: 14,
    fontWeight: '800',
  },
});
