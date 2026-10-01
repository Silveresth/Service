import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';

import { tr } from '../i18n';
/**
 * Curseur de valeur (glisser ou toucher la barre) avec boutons − / +.
 * Aucune dépendance native.
 */
export default function RangeSlider({ value, onChange, min = 1, max = 100, step = 1, unit = '' }) {
  const { theme } = useTheme();
  const [largeur, setLargeur] = useState(0);
  const borner = (v) => Math.min(max, Math.max(min, Math.round(v / step) * step));

  // Gestes de la barre (système de réponse au toucher de la vue) : recréés à chaque
  // affichage, ils utilisent toujours la largeur et les réglages à jour
  const depuisPosition = (x) => {
    const w = largeur || 1;
    return borner(min + (Math.min(Math.max(x, 0), w) / w) * (max - min));
  };
  const deplacer = (e) => onChange(depuisPosition(e.nativeEvent.locationX));
  const gestes = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: deplacer,
    onResponderMove: deplacer,
  };

  const ratio = (value - min) / (max - min || 1);

  return (
    <View>
      <View style={styles.entete}>
        <TouchableOpacity
          style={[styles.pas, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => onChange(borner(value - step))}
          accessibilityLabel={tr('Diminuer')}
        >
          <Ionicons name="remove" size={18} color={theme.textMain} />
        </TouchableOpacity>
        <Text style={[styles.valeur, { color: theme.primary }]}>
          {value} {unit}
        </Text>
        <TouchableOpacity
          style={[styles.pas, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => onChange(borner(value + step))}
          accessibilityLabel={tr('Augmenter')}
        >
          <Ionicons name="add" size={18} color={theme.textMain} />
        </TouchableOpacity>
      </View>

      <View
        style={styles.zone}
        onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        {...gestes}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={tr('Rayon de recherche')}
        accessibilityValue={{ min, max, now: value, text: `${value} ${unit}` }}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') onChange(borner(value + step));
          if (e.nativeEvent.actionName === 'decrement') onChange(borner(value - step));
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      >
        <View pointerEvents="none" style={[styles.piste, { backgroundColor: theme.border }]}>
          <View style={[styles.rempli, { width: `${ratio * 100}%`, backgroundColor: theme.primary }]} />
        </View>
        {largeur > 0 && (
          <View
            pointerEvents="none"
            style={[styles.poignee, { left: ratio * largeur - 13, backgroundColor: theme.primary, borderColor: theme.card }]}
          />
        )}
      </View>

      <View style={styles.bornes}>
        <Text style={[styles.borne, { color: theme.textSub }]}>
          {min} {unit}
        </Text>
        <Text style={[styles.borne, { color: theme.textSub }]}>
          {max} {unit}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  borne: { fontSize: 11 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  pas: { width: 36, height: 36, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  valeur: { fontSize: 20, fontWeight: '800' },
  zone: { height: 40, justifyContent: 'center', marginTop: 6 },
  piste: { height: 6, borderRadius: 3, overflow: 'hidden' },
  rempli: { height: 6 },
  poignee: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  bornes: { flexDirection: 'row', justifyContent: 'space-between' },
});
