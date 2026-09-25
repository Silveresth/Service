import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import api from '../../api/axios';

const SECTOR_COLORS = [
  '#10b981', '#0284c7', '#a855f7', '#f59e0b',
  '#ec4899', '#3b82f6', '#e11d48', '#0d9488',
];

export default function SecteursScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = () => {
    setLoading(true);
    api.get('/categories/')
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.warn('[Secteurs] Fetch error:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = categories.filter((c) =>
    (c.nom || '').toLowerCase().includes(query.toLowerCase()) ||
    (c.description || '').toLowerCase().includes(query.toLowerCase())
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Secteurs d'activité"
        showBack={true}
        navigation={navigation}
        onRefresh={loadData}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Banner */}
        <View style={[styles.bannerCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.bannerIconBox}>
            <Ionicons name="grid" size={26} color="#38bdf8" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerTitle, { color: theme.textMain }]}>
              {loading ? '...' : categories.length} secteurs disponibles
            </Text>
            <Text style={[styles.bannerSub, { color: theme.textMuted }]}>
              Trouvez rapidement un artisan par domaine de compétence au Togo
            </Text>
          </View>
        </View>

        {/* Search */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, marginBottom: 16 },
          ]}
        >
          <Ionicons name="search" size={18} color={theme.textSub} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: theme.textMain }]}
            placeholder="Rechercher un secteur (plomberie, électricité...)"
            placeholderTextColor={theme.textSub}
            value={query}
            onChangeText={setQuery}
          />
          {!!query && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color={theme.textSub} />
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filtered.map((cat, idx) => {
              const color = SECTOR_COLORS[idx % SECTOR_COLORS.length];

              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.sectorCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                  ]}
                  onPress={() =>
                    navigation.navigate('Services', {
                      categoryId: cat.id,
                      categoryName: cat.nom,
                    })
                  }
                  activeOpacity={0.8}
                >
                  <View style={[styles.sectorIconBox, { backgroundColor: `${color}20` }]}>
                    <Ionicons name="construct" size={22} color={color} />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sectorName, { color: theme.textMain }]}>{cat.nom}</Text>
                    <Text style={[styles.sectorDesc, { color: theme.textMuted }]} numberOfLines={2}>
                      {cat.description || 'Prestations spécialisées avec artisans certifiés.'}
                    </Text>
                  </View>

                  <Ionicons name="chevron-forward" size={18} color={theme.textSub} />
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
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
    marginBottom: 16,
  },
  bannerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(2, 132, 199, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  bannerSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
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
  sectorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    gap: 14,
  },
  sectorIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectorName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  sectorDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
});
