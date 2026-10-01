import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, AccessibilityInfo } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { tr } from '../i18n';

/* Une seule animation partagée par tous les blocs : pulsation fluide sur le thread natif. */
const pulse = new Animated.Value(0.45);
let running = null;
let users = 0;

function startPulse() {
  users += 1;
  if (running) return;
  running = Animated.loop(
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.45, duration: 700, useNativeDriver: true }),
    ])
  );
  // Accessibilité : pas d'animation si l'utilisateur a réduit les mouvements
  AccessibilityInfo.isReduceMotionEnabled()
    .then((reduce) => {
      if (!reduce && running) running.start();
    })
    .catch(() => running && running.start());
}

function stopPulse() {
  users = Math.max(0, users - 1);
  if (users === 0 && running) {
    running.stop();
    running = null;
  }
}

export function SkeletonBlock({ width = '100%', height = 12, radius = 8, style }) {
  const { theme } = useTheme();
  useEffect(() => {
    startPulse();
    return stopPulse;
  }, []);
  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: theme.border, opacity: pulse }, style]}
    />
  );
}

/** Carte fantôme générique (liste de réservations, services, notifications…). */
export function SkeletonCard({ lines = 2, avatar = false, media = false }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
      {media && <SkeletonBlock height={120} radius={12} style={styles.media} />}
      <View style={styles.row}>
        {avatar && <SkeletonBlock width={44} height={44} radius={22} />}
        <View style={styles.lignes}>
          <SkeletonBlock width="65%" height={14} />
          {Array.from({ length: lines }).map((_, i) => (
            <SkeletonBlock key={i} width={i === lines - 1 ? '40%' : '90%'} height={10} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** Liste de cartes fantômes, annoncée aux lecteurs d'écran comme « chargement ». */
export default function SkeletonList({ count = 4, ...cardProps }) {
  const done = useRef(false);
  useEffect(() => {
    if (!done.current) {
      done.current = true;
      AccessibilityInfo.announceForAccessibility?.('Chargement en cours');
    }
  }, []);
  return (
    <View style={styles.liste} accessibilityRole="progressbar" accessibilityLabel={tr('Chargement en cours')}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} {...cardProps} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  media: { marginBottom: 12 },
  lignes: { flex: 1, gap: 8 },
  liste: { gap: 12 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
