// « En continuant, vous acceptez nos conditions » : sous les boutons qui peuvent créer un compte.
import React, { useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, TEXTE } from '../theme/mesures';
import { FenetreMentionsLegales } from '../screens/shared/compte/FenetresReglages';
import { tr } from '../i18n';

export default function MentionConditions() {
  const { theme } = useTheme();
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <Text style={[s.texte, { color: theme.textSub }]} onPress={() => setOuverte(true)} accessibilityRole="link">
        {tr('En créant un compte ou en vous connectant, vous acceptez nos')}{' '}
        <Text style={[s.lien, { color: theme.primary }]}>{tr('conditions d’utilisation et notre politique de confidentialité')}</Text>.
      </Text>
      <FenetreMentionsLegales visible={ouverte} onFermer={() => setOuverte(false)} />
    </>
  );
}

const s = StyleSheet.create({
  texte: { fontSize: TEXTE.petit, lineHeight: 17, textAlign: 'center', marginTop: ESPACE.l },
  lien: { fontWeight: '700', textDecorationLine: 'underline' },
});
