// Résumé du programme fidélité (clients uniquement) ; ouvre l'écran des récompenses.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, TEXTE } from '../../../theme/mesures';
import commun from './styles';
import { tr } from '../../../i18n';

export default function CarteFidelite({ fidelite, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      style={[commun.carte, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
    >
      <View style={commun.enteteCarte}>
        <Text style={[commun.titreCarte, { color: theme.textMain }]}>{tr('Programme fidélité')}</Text>
        <Text style={[s.niveau, { color: fidelite.niveau_color || '#d97706' }]}>{tr(fidelite.niveau_label)}</Text>
      </View>
      <Text style={[s.points, { color: theme.textMuted }]}>
        {tr('{0} points disponibles', [fidelite.points])}
        {fidelite.recompenses?.some((r) => r.disponible) ? tr(' · une récompense vous attend !') : ''}
      </Text>
      <View style={[s.piste, { backgroundColor: theme.surface }]}>
        <View style={[s.progression, { width: `${fidelite.progress_pct || 0}%`, backgroundColor: fidelite.niveau_color || '#10b981' }]} />
      </View>
      <Text style={[s.lien, { color: theme.primary }]}>{tr('Voir mes récompenses')} →</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  niveau: { fontWeight: '900', fontSize: TEXTE.corps },
  points: { fontSize: TEXTE.corps, marginTop: 6 },
  piste: { height: 12, borderRadius: 6, marginTop: ESPACE.s + 2, overflow: 'hidden' },
  progression: { height: 12, borderRadius: 6 },
  lien: { fontWeight: '800', fontSize: TEXTE.corps, marginTop: ESPACE.s, marginBottom: ESPACE.s },
});
