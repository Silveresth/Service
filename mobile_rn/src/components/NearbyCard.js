import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { formatDistance } from '../utils/geo';
import { ETAT } from '../theme/mesures';
import { tr } from '../i18n';

/**
 * Carte « à proximité » (accueil + page Services) : photo, titre, sous-titre, distance
 * réelle (ou ville) et note ; en dessous, « Itinéraire » (si l'atelier est localisé)
 * et « Réserver ».
 */
export default function NearbyCard({ title, subtitle, photo, verifie, distanceKm, ville, note, nbAvis, onPress, onGps, onBook }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.haut}>
        <View>
          {photo ? (
            <Image source={{ uri: photo }} style={styles.avatar} transition={150} />
          ) : (
            <View style={[styles.avatar, styles.centre, { backgroundColor: theme.surface }]}>
              <Ionicons name="person" size={24} color={theme.primary} />
            </View>
          )}
          {verifie && (
            <View style={[styles.verifie, { borderColor: theme.card }]}>
              <Ionicons name="checkmark" size={10} color="#ffffff" />
            </View>
          )}
        </View>

        <View style={styles.infos}>
          <Text style={[styles.titre, { color: theme.textMain }]} numberOfLines={2}>
            {tr(title)}
          </Text>
          {!!subtitle && (
            <Text style={[styles.sousTitre, { color: theme.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
          <View style={styles.meta}>
            {distanceKm != null ? (
              <View style={styles.metaItem}>
                <Ionicons name="navigate" size={12} color={theme.primary} />
                <Text style={[styles.metaTexte, { color: theme.primary }]}>
                  {tr('à')} {formatDistance(distanceKm)}
                </Text>
              </View>
            ) : (
              !!ville && (
                <View style={styles.metaItem}>
                  <Ionicons name="location-outline" size={12} color={theme.textSub} />
                  <Text style={[styles.metaTexte, { color: theme.textSub }]}>{ville}</Text>
                </View>
              )
            )}
            <View style={styles.metaItem}>
              <Ionicons name="star" size={12} color={ETAT.attention} />
              <Text style={[styles.metaTexte, styles.orange]}>{note ? `${note}${nbAvis ? ` (${nbAvis})` : ''}` : tr('Nouveau')}</Text>
            </View>
          </View>
        </View>
      </View>

      {(!!onGps || !!onBook) && (
        <View style={styles.boutons}>
          {!!onGps && (
            <TouchableOpacity
              style={[styles.bouton, { backgroundColor: theme.surface, borderColor: theme.border }]}
              onPress={onGps}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={tr('Itinéraire vers {0}', [title])}
            >
              <Ionicons name="navigate-outline" size={17} color={theme.textMain} />
              <Text style={[styles.boutonTexte, { color: theme.textMain }]} numberOfLines={1}>
                {tr('Itinéraire')}
              </Text>
            </TouchableOpacity>
          )}
          {!!onBook && (
            <TouchableOpacity
              style={[styles.bouton, { backgroundColor: theme.primary, borderColor: theme.primary }]}
              onPress={onBook}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={tr('Réserver {0}', [title])}
            >
              <Ionicons name="calendar-outline" size={17} color="#ffffff" />
              <Text style={[styles.boutonTexte, styles.blanc]} numberOfLines={1}>
                {tr('Réserver')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { padding: 15, borderRadius: 16, borderWidth: 1 },
  haut: { flexDirection: 'row', alignItems: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 58, height: 58, borderRadius: 29 },
  verifie: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: ETAT.succes,
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  infos: { flex: 1, marginLeft: 12 },
  titre: { fontSize: 14, fontWeight: '800' },
  sousTitre: { fontSize: 12, marginTop: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 5 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaTexte: { fontSize: 12, fontWeight: '700' },
  orange: { color: ETAT.attention },
  blanc: { color: '#ffffff' },
  boutons: { flexDirection: 'row', gap: 10, marginTop: 12 },
  bouton: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  boutonTexte: { fontSize: 14, fontWeight: '800' },
});
