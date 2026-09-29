import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, PanResponder, StyleSheet } from 'react-native';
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
  const largeurRef = useRef(0);
  const valeurRef = useRef(value);
  valeurRef.current = value;

  const borner = (v) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  const depuisPosition = (x) => {
    const w = largeurRef.current || 1;
    return borner(min + (Math.min(Math.max(x, 0), w) / w) * (max - min));
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => onChange(depuisPosition(e.nativeEvent.locationX)),
      onPanResponderMove: (e) => onChange(depuisPosition(e.nativeEvent.locationX)),
    })
  ).current;

  const ratio = (value - min) / (max - min || 1);

  return (
    <View>
      <View style={styles.entete}>
        <TouchableOpacity
          style={[styles.pas, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => onChange(borner(valeurRef.current - step))}
          accessibilityLabel={tr('Diminuer')}
        >
          <Ionicons name="remove" size={18} color={theme.textMain} />
        </TouchableOpacity>
        <Text style={[styles.valeur, { color: theme.primary }]}>
          {value} {unit}
        </Text>
        <TouchableOpacity
          style={[styles.pas, { backgroundColor: theme.surface, borderColor: theme.border }]}
          onPress={() => onChange(borner(valeurRef.current + step))}
          accessibilityLabel={tr('Augmenter')}
        >
          <Ionicons name="add" size={18} color={theme.textMain} />
        </TouchableOpacity>
      </View>

      <View
        style={styles.zone}
        onLayout={(e) => {
          largeurRef.current = e.nativeEvent.layout.width;
          setLargeur(e.nativeEvent.layout.width);
        }}
        {...pan.panHandlers}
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
        <Text style={{ color: theme.textSub, fontSize: 11 }}>
          {min} {unit}
        </Text>
        <Text style={{ color: theme.textSub, fontSize: 11 }}>
          {max} {unit}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
