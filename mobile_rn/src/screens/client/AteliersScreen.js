import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

const VILLES = ['Toutes', 'Lomé', 'Kara', 'Kpalimé', 'Atakpamé', 'Sokodé', 'Tsévié'];

export default function AteliersScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();

  const [ateliers, setAteliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedVille, setSelectedVille] = useState('Toutes');

  const loadData = () => {
    setLoading(true);
    api.get('/ateliers/')
      .then((res) => setAteliers(Array.isArray(res.data) ? res.data : []))
      .catch((err) => console.warn('[Ateliers] Fetch error:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredAteliers = useMemo(() => {
    return ateliers.filter((a) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        a.nom?.toLowerCase().includes(q) ||
        a.adresse?.toLowerCase().includes(q) ||
        a.prestataire?.nom_complet?.toLowerCase().includes(q);

      const matchCity =
        selectedVille === 'Toutes' ||
        a.adresse?.toLowerCase().includes(selectedVille.toLowerCase()) ||
        a.nom?.toLowerCase().includes(selectedVille.toLowerCase());

      return matchSearch && matchCity;
    });
  }, [ateliers, search, selectedVille]);

  const handleCall = (phone) => {
    if (!phone) {
      showToast('Numéro non disponible', 'info');
      return;
    }
    Linking.openURL(`tel:${phone}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Ateliers & Garages"
        showBack={true}
        navigation={navigation}
        onRefresh={loadData}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Banner */}
        <View style={[styles.bannerCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.bannerIconBox}>
            <Ionicons name="storefront" size={24} color="#a855f7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerTitle, { color: theme.textMain }]}>
              {loading ? '...' : ateliers.length} ateliers partenaires
            </Text>
            <Text style={[styles.bannerSub, { color: theme.textMuted }]}>
              Rendez-vous directement dans les garages et ateliers agréés au Togo
            </Text>
          </View>
        </View>

        {/* Search Input */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, marginBottom: 12 },
          ]}
        >
          <Ionicons name="search" size={18} color={theme.textSub} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: theme.textMain }]}
            placeholder="Rechercher un atelier, garage, quartier..."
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

        {/* City Filter Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: 16 }}
          contentContainerStyle={{ gap: 8 }}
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
                    { color: theme.textMain },
                    isSelected && { color: '#ffffff', fontWeight: '800' },
                  ]}
                >
                  {v}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : filteredAteliers.length === 0 ? (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <Text style={{ fontSize: 40, marginBottom: 10 }}>📍</Text>
            <Text style={[styles.emptyText, { color: theme.textMain }]}>Aucun atelier trouvé</Text>
            <Text style={{ color: theme.textMuted, fontSize: 13, marginTop: 4 }}>
              Essayez une autre ville ou un autre terme de recherche.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            {filteredAteliers.map((a) => {
              const phone = a.telephone || a.prestataire?.user?.telephone || a.prestataire?.telephone;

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
                        {a.prestataire?.nom_complet || 'Artisan certifié'}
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

                  {a.horaires && (
                    <View style={styles.cardInfoRow}>
                      <Ionicons name="time-outline" size={16} color={theme.textSub} />
                      <Text style={[styles.infoText, { color: theme.textMuted }]}>{a.horaires}</Text>
                    </View>
                  )}

                  <View style={[styles.cardActions, { borderTopColor: theme.border }]}>
                    <TouchableOpacity
                      style={[styles.callBtn, { backgroundColor: theme.surface }]}
                      onPress={() => handleCall(phone)}
                    >
                      <Ionicons name="call" size={15} color="#10b981" />
                      <Text style={{ color: '#10b981', fontWeight: '700', fontSize: 13 }}>Appeler</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.chatBtn, { backgroundColor: theme.primary }]}
                      onPress={() => navigation.navigate('Chat', { prestataireId: a.prestataire?.id })}
                    >
                      <Ionicons name="chatbubbles" size={15} color="#ffffff" />
                      <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: 13 }}>Message</Text>
                    </TouchableOpacity>
                  </View>
                </View>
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
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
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
  cityPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  cityPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 18,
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
    width: 44,
    height: 44,
    borderRadius: 14,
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
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  callBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
  chatBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 6,
  },
});
