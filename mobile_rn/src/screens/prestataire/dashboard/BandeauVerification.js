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
      <Ionicons name={v.icon} size={24} color={v.color} />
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
  bandeau: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, padding: ESPACE.m, borderRadius: RAYON.carte, borderWidth: 1, marginBottom: ESPACE.m + 2 },
  texte: { flex: 1 },
  titre: { fontWeight: '800', fontSize: TEXTE.normal },
  sousTitre: { fontSize: TEXTE.petit, marginTop: 1 },
  bouton: { paddingHorizontal: ESPACE.m, paddingVertical: 7, borderRadius: RAYON.moyen },
  boutonTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.secondaire },
});
