// Chargement ou liste vide dans les fenêtres du compte ; sinon affiche la liste.
import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, TEXTE } from '../../../theme/mesures';

export default function EtatListe({ chargement, vide, icone, texte, children }) {
  const { theme } = useTheme();
  if (chargement) return <ActivityIndicator color={theme.primary} style={s.chargement} />;
  if (vide) {
    return (
      <View style={s.vide}>
        <Ionicons name={icone} size={36} color={theme.textSub} style={s.icone} />
        <Text style={[s.texte, { color: theme.textMuted }]}>{texte}</Text>
      </View>
    );
  }
  return children;
}

const s = StyleSheet.create({
  chargement: { marginVertical: 30 },
  vide: { alignItems: 'center', paddingVertical: 30 },
  icone: { marginBottom: ESPACE.s },
  texte: { fontSize: TEXTE.normal },
});
