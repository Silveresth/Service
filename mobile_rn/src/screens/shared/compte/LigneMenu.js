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
        {typeof icone === 'string' ? <Ionicons name={icone} size={18} color={couleur} /> : icone}
      </View>
      <View style={commun.flex}>
        <Text style={[s.titre, { color: theme.textMain }]}>{titre}</Text>
        {!!sous && <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{sous}</Text>}
      </View>
      {droite || <Ionicons name="chevron-forward" size={18} color={theme.textSub} />}
    </Conteneur>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, paddingVertical: ESPACE.s + 2 },
  icone: { width: 38, height: 38, borderRadius: RAYON.champ, alignItems: 'center', justifyContent: 'center' },
  titre: { fontSize: 14, fontWeight: '700' },
});
