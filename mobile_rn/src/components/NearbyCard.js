import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { formatDistance } from '../utils/geo';

import { tr } from '../i18n';
/**
 * Ligne « à proximité » (accueil + page Services) : photo, titre, sous-titre,
 * distance réelle (ou ville), note, bouton GPS interne et bouton Réserver.
 */
export default function NearbyCard({
  title,
  subtitle,
  photo,
  verifie,
  distanceKm,
  ville,
  note,
  nbAvis,
  onPress,
  onGps,
  onBook,
}) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.avatarBox}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.avatar} transition={150} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: theme.surface }]}>
            <Ionicons name="person" size={20} color={theme.primary} />
          </View>
        )}
        {verifie && (
          <View style={styles.verifiedDot}>
            <Ionicons name="checkmark" size={10} color="#ffffff" />
          </View>
        )}
      </View>

      <View style={styles.infos}>
        <Text style={[styles.title, { color: theme.textMain }]} numberOfLines={1}>
          {tr(title)}
        </Text>
        {!!subtitle && (
          <Text style={[styles.subtitle, { color: theme.textMuted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
        <View style={styles.metaRow}>
          {distanceKm != null ? (
            <View style={styles.metaItem}>
              <Ionicons name="navigate" size={11} color={theme.primary} />
              <Text style={[styles.metaText, { color: theme.primary }]}>{tr('à')} {formatDistance(distanceKm)}</Text>
            </View>
          ) : (
            !!ville && (
              <View style={styles.metaItem}>
                <Ionicons name="location-outline" size={11} color={theme.textSub} />
                <Text style={[styles.metaText, { color: theme.textSub }]}>{ville}</Text>
              </View>
            )
          )}
          <View style={styles.metaItem}>
            <Ionicons name="star" size={11} color="#f59e0b" />
            <Text style={[styles.metaText, styles.orange]}>
              {note ? `${note}${nbAvis ? ` (${nbAvis})` : ''}` : tr('Nouveau')}
            </Text>
          </View>
        </View>
      </View>

      {!!onGps && (
        <TouchableOpacity
          style={styles.gpsBtn}
          onPress={onGps}
          accessibilityLabel={tr('Itinéraire vers {0}', [title])}
          activeOpacity={0.8}
        >
          <Ionicons name="navigate" size={16} color="#10b981" />
        </TouchableOpacity>
      )}

      {!!onBook && (
        <TouchableOpacity
          style={[styles.bookBtn, { backgroundColor: theme.primary }]}
          onPress={onBook}
          activeOpacity={0.8}
          accessibilityLabel={tr('Réserver {0}', [title])}
        >
          <Text style={styles.bookText}>{tr('Réserver')}</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  infos: { flex: 1, paddingRight: 8 },
  orange: { color: '#f59e0b' },
  card: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 16, borderWidth: 1 },
  avatarBox: { position: 'relative', marginRight: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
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
  title: { fontSize: 14, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  metaText: { fontSize: 11, fontWeight: '700' },
  gpsBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#10b981',
    backgroundColor: 'rgba(16,185,129,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  bookBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  bookText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
});
