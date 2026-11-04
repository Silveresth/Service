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
      accessibilityRole="button"
    >
      <View style={styles.haut}>
        <View style={styles.avatarBox}>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.avatar} transition={150} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: theme.surface }]}>
              <Ionicons name="person" size={30} color={theme.primary} />
            </View>
          )}
          {verifie && (
            <View style={styles.verifiedDot}>
              <Ionicons name="checkmark" size={14} color="#ffffff" />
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
                <Ionicons name="navigate" size={16} color={theme.primary} />
                <Text style={[styles.metaText, { color: theme.primary }]}>{tr('à')} {formatDistance(distanceKm)}</Text>
              </View>
            ) : (
              !!ville && (
                <View style={styles.metaItem}>
                  <Ionicons name="location-outline" size={16} color={theme.textSub} />
                  <Text style={[styles.metaText, { color: theme.textSub }]}>{ville}</Text>
                </View>
              )
            )}
            <View style={styles.metaItem}>
              <Ionicons name="star" size={16} color="#d97706" />
              <Text style={[styles.metaText, styles.orange]}>
                {note ? `${note}${nbAvis ? ` (${nbAvis})` : ''}` : tr('Nouveau')}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {(!!onGps || !!onBook) && (
        <View style={styles.actions}>
          {!!onGps && (
            <TouchableOpacity
              style={[styles.action, styles.gpsBtn, { borderColor: theme.primary }]}
              onPress={onGps}
              accessibilityRole="button"
              accessibilityLabel={tr('Itinéraire vers {0}', [title])}
              activeOpacity={0.8}
            >
              <Ionicons name="navigate" size={22} color={theme.primary} />
              <Text style={[styles.actionTexte, { color: theme.primary }]}>{tr('Y aller')}</Text>
            </TouchableOpacity>
          )}
          {!!onBook && (
            <TouchableOpacity
              style={[styles.action, { backgroundColor: theme.primary }]}
              onPress={onBook}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={tr('Réserver {0}', [title])}
            >
              <Ionicons name="checkmark-circle" size={22} color="#ffffff" />
              <Text style={[styles.actionTexte, styles.blanc]}>{tr('Réserver')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  infos: { flex: 1 },
  orange: { color: '#d97706' },
  blanc: { color: '#ffffff' },
  card: { padding: 14, borderRadius: 18, borderWidth: 1.5, gap: 12 },
  haut: { flexDirection: 'row', alignItems: 'center' },
  avatarBox: { position: 'relative', marginRight: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  verifiedDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    backgroundColor: '#047857',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 16, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 14 },
  gpsBtn: { borderWidth: 2 },
  actionTexte: { fontSize: 17, fontWeight: '800' },
});
