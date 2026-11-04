/* État de la vérification d'identité, avec accès au dossier si nécessaire. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { VERIFICATION } from './constantes';
import { tr } from '../../../i18n';

export default function BandeauVerification({ statut, onOuvrir }) {
  const { theme } = useTheme();
  const v = VERIFICATION[statut] || VERIFICATION.non_verifie;
  const aFaire = ['non_verifie', 'rejete'].includes(statut);
  return (
    <View style={[s.bandeau, { borderColor: v.color, backgroundColor: teinte(v.color, 0.05) }]}>
      <Ionicons name={v.icon} size={34} color={v.color} />
      <View style={s.texte}>
        <Text style={[s.titre, { color: theme.textMain }]}>{tr(v.label)}</Text>
        <Text style={[s.sousTitre, { color: theme.textSub }]}>{tr('+80% de réservations avec un profil vérifié')}</Text>
      </View>
      {aFaire && (
        <TouchableOpacity
          style={[s.bouton, statut === 'rejete' ? s.boutonRejete : s.boutonVert]}
          onPress={onOuvrir}
          accessibilityRole="button"
        >
          <Text style={s.boutonTexte}>{statut === 'rejete' ? tr('Resoumettre') : tr('Vérifier')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  boutonRejete: { backgroundColor: '#dc2626' },
  boutonVert: { backgroundColor: ETAT.succes },
  bandeau: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: ESPACE.m, padding: 14, borderRadius: RAYON.carte, borderWidth: 2, marginBottom: ESPACE.m + 2 },
  texte: { flex: 1, minWidth: 160 },
  titre: { fontWeight: '900', fontSize: TEXTE.corps },
  sousTitre: { fontSize: TEXTE.normal, marginTop: 2 },
  bouton: { paddingHorizontal: ESPACE.l, minHeight: 52, justifyContent: 'center', borderRadius: RAYON.champ },
  boutonTexte: { color: '#ffffff', fontWeight: '900', fontSize: TEXTE.corps },
});
