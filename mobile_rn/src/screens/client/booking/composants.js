// Éléments communs des étapes de l'assistant : grand choix (ui.js), champ, tuile de média.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export { GrandChoix } from '../../../components/ui';

export function Champ({ libelle, style, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={style}>
      {!!libelle && <Text style={[s.libelle, { color: theme.textMain }]}>{libelle}</Text>}
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }, props.multiline && s.zone]}
        placeholderTextColor={theme.textSub}
        {...props}
      />
    </View>
  );
}

/** Tuile carrée pour ajouter un média : grosse icône + un mot. */
export function TuileMedia({ icone, texte, couleur, actif, onPress }) {
  const { theme } = useTheme();
  const c = couleur || theme.primary;
  const couleurTexte = actif ? '#ffffff' : theme.textMain;
  return (
    <TouchableOpacity
      style={[s.media, { backgroundColor: actif ? c : theme.card, borderColor: c }]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={texte}
    >
      <Ionicons name={icone} size={36} color={actif ? '#ffffff' : c} />
      <Text style={[s.mediaTexte, { color: couleurTexte }]} numberOfLines={2}>
        {texte}
      </Text>
    </TouchableOpacity>
  );
}

export { default as commun } from './styles';

const s = StyleSheet.create({
  libelle: { fontSize: TEXTE.corps, fontWeight: '800', marginBottom: 8 },
  champ: { borderWidth: 2, borderRadius: 16, paddingHorizontal: ESPACE.m + 2, minHeight: 60, fontSize: TEXTE.corps },
  zone: { minHeight: 100, paddingTop: 12, textAlignVertical: 'top' },
  media: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 104, borderRadius: RAYON.grand, borderWidth: 2, padding: 8 },
  mediaTexte: { fontSize: TEXTE.normal, fontWeight: '800', textAlign: 'center' },
});
