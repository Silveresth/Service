/* Ligne de menu du compte : pastille d'icône, titre, sous-titre et flèche
   (ou un élément à droite, comme un interrupteur). */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, teinte } from '../../../theme/mesures';
import commun from './styles';

export default function LigneMenu({ icone, couleur, fond, titre, sous, onPress, disabled, droite, style }) {
  const { theme } = useTheme();
  const Conteneur = onPress ? TouchableOpacity : View;
  return (
    <Conteneur style={[s.ligne, style]} onPress={onPress} disabled={disabled} accessibilityRole={onPress ? 'button' : undefined}>
      <View style={[s.icone, { backgroundColor: fond || teinte(couleur, 0.15) }]}>
        {typeof icone === 'string' ? <Ionicons name={icone} size={24} color={couleur} /> : icone}
      </View>
      <View style={commun.flex}>
        <Text style={[s.titre, { color: theme.textMain }]}>{titre}</Text>
        {!!sous && <Text style={[s.sous, { color: theme.textMuted }]}>{sous}</Text>}
      </View>
      {droite || <Ionicons name="chevron-forward" size={24} color={theme.textSub} />}
    </Conteneur>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m + 2, minHeight: 64, paddingVertical: ESPACE.m },
  icone: { width: 48, height: 48, borderRadius: RAYON.champ, alignItems: 'center', justifyContent: 'center' },
  titre: { fontSize: 18, fontWeight: '700' },
  sous: { fontSize: 15, marginTop: 2 },
});
