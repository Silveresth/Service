// Choix du réseau Mobile Money (T-Money / Moov Flooz). ordre : identifiants dans l'ordre d'affichage.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, ETAT, RAYON, teinte } from '../theme/mesures';
import { tr } from '../i18n';

const RESEAUX = { TMONEY: 'T-Money', FLOOZ: 'Moov Flooz' };

export default function ChoixReseau({ valeur, onChoisir, ordre = ['TMONEY', 'FLOOZ'] }) {
  const { theme } = useTheme();
  return (
    <View style={s.reseaux}>
      {ordre.map((id) => {
        const choisi = valeur === id;
        return (
          <TouchableOpacity
            key={id}
            style={[s.reseau, choisi ? { borderColor: theme.primary, backgroundColor: teinte(ETAT.bleu, 0.1) } : { borderColor: theme.border, backgroundColor: theme.surface }]}
            onPress={() => onChoisir(id)}
          >
            <Text style={[s.texte, { color: choisi ? theme.primary : theme.textMain }]}>{tr(RESEAUX[id])}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  reseaux: { flexDirection: 'row', gap: ESPACE.s + 2, marginTop: 6, marginBottom: 14 },
  reseau: { flex: 1, paddingVertical: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  texte: { fontWeight: '800' },
});
