/* Bouton « Thème » de l'en-tête (à côté de « Écouter ») : ouvre le choix des thèmes.
   Le changement est animé par ThemeContext. */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from './Fenetre';
import { useTheme } from '../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../theme/mesures';
import { tr } from '../i18n';

function ChoixThemes({ onChoisi }) {
  const { theme, themeId, setTheme, themes } = useTheme();
  return (
    <View style={s.options}>
      {themes.map((th) => {
        const actif = themeId === th.id;
        return (
          <TouchableOpacity
            key={th.id}
            style={[s.option, { backgroundColor: theme.surface, borderColor: actif ? theme.primary : theme.border }, actif && s.optionActive]}
            onPress={() => {
              onChoisi();
              // Laisser la fenêtre se fermer avant l'animation de changement de thème
              setTimeout(() => setTheme(th.id), 180);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: actif }}
          >
            <View style={[s.pastille, { backgroundColor: th.bg, borderColor: th.border }]}>
              <View style={[s.point, { backgroundColor: th.primary }]} />
            </View>
            <Text style={[s.libelle, { color: theme.textMain }]}>{tr(th.label)}</Text>
            {actif && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export default function BoutonTheme({ style }) {
  const { theme } = useTheme();
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <TouchableOpacity
        style={[s.bouton, { backgroundColor: theme.card, borderColor: theme.border }, style]}
        onPress={() => setOuvert(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={tr('Thème & Apparence')}
      >
        <Ionicons name="color-palette-outline" size={19} color={theme.textMain} />
      </TouchableOpacity>
      {ouvert && (
        <Fenetre visible titre={tr('Choisir un thème')} onFermer={() => setOuvert(false)} position="centre">
          <ChoixThemes onChoisi={() => setOuvert(false)} />
        </Fenetre>
      )}
    </>
  );
}

const s = StyleSheet.create({
  bouton: { width: 38, height: 38, borderRadius: RAYON.champ, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  options: { gap: ESPACE.s, marginTop: ESPACE.s + 2 },
  option: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: 14, borderWidth: 1, gap: ESPACE.m },
  optionActive: { borderWidth: 2 },
  pastille: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  point: { width: 12, height: 12, borderRadius: 6 },
  libelle: { fontSize: TEXTE.corps, fontWeight: '700', flex: 1 },
});
