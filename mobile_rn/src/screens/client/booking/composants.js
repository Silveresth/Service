// Éléments communs des étapes de l'assistant : carte, champ de saisie, bouton de média.
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export function Carte({ titre, sousTitre, children }) {
  const { theme } = useTheme();
  return (
    <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[s.titre, { color: theme.textMain }]}>{titre}</Text>
      {!!sousTitre && <Text style={[s.sousTitre, { color: theme.textSub }]}>{sousTitre}</Text>}
      {children}
    </View>
  );
}

export function Champ({ libelle, style, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={style}>
      {!!libelle && <Text style={[s.libelle, { color: theme.textSub }]}>{libelle}</Text>}
      <TextInput
        style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholderTextColor={theme.textSub}
        {...props}
      />
    </View>
  );
}

export function BoutonMedia({ icone, couleur, texte, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[s.media, { backgroundColor: theme.surface, borderColor: theme.border }]} onPress={onPress} activeOpacity={0.8}>
      <Ionicons name={icone} size={20} color={couleur || theme.primary} />
      <Text style={[s.mediaTexte, { color: theme.textMain }]}>{texte}</Text>
    </TouchableOpacity>
  );
}

export { default as commun } from './styles';

const s = StyleSheet.create({
  carte: { borderRadius: 18, borderWidth: 1, padding: ESPACE.l },
  titre: { fontSize: TEXTE.corps, fontWeight: '800' },
  sousTitre: { fontSize: TEXTE.secondaire, marginTop: 2, marginBottom: ESPACE.m },
  libelle: { fontSize: TEXTE.secondaire, fontWeight: '700', marginBottom: 6 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: ESPACE.m, height: 44, fontSize: TEXTE.normal },
  media: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ESPACE.m,
    borderRadius: RAYON.champ,
    borderWidth: 1,
    gap: ESPACE.s,
  },
  mediaTexte: { fontSize: TEXTE.normal, fontWeight: '700' },
});
