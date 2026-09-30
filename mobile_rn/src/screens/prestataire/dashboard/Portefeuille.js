/* Portefeuille Pro : solde et accès recharge / retrait / historique. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { tr } from '../../../i18n';

export default function Portefeuille({ solde, formule, onRecharger, onRetrait, onHistorique }) {
  const { theme } = useTheme();
  const boutons = [
    { label: tr('Recharger'), icone: 'add-circle', fond: ETAT.succes, onPress: onRecharger },
    { label: tr('Retrait'), icone: 'arrow-up-circle', fond: ETAT.info, onPress: onRetrait },
    { label: tr('Historique'), icone: 'time', fond: theme.surface, texte: theme.textMain, onPress: onHistorique },
  ];
  return (
    <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.entete}>
        <View style={s.titre}>
          <View style={[s.icone, { backgroundColor: theme.surface }]}>
            <Ionicons name="wallet" size={18} color={theme.primary} />
          </View>
          <Text style={[s.titreTexte, { color: theme.textMuted }]}>{tr('Portefeuille Pro')}</Text>
        </View>
        <View style={[s.formule, { backgroundColor: theme.surface }]}>
          <Text style={[s.formuleTexte, { color: theme.primary }]}>{formule.toUpperCase()}</Text>
        </View>
      </View>
      <View style={s.solde}>
        <Text style={[s.montant, { color: theme.textMain }]}>{solde.toLocaleString('fr-FR')}</Text>
        <Text style={[s.devise, { color: theme.primary }]}>{tr('FCFA')}</Text>
      </View>
      <View style={[s.actions, { borderTopColor: theme.border }]}>
        {boutons.map((b) => (
          <TouchableOpacity key={b.label} style={[s.bouton, { backgroundColor: b.fond }]} onPress={b.onPress} accessibilityRole="button">
            <Ionicons name={b.icone} size={16} color={b.texte || '#ffffff'} />
            <Text style={[s.boutonTexte, { color: b.texte || '#ffffff' }]}>{tr(b.label)}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  carte: { borderRadius: RAYON.grand, borderWidth: 1, padding: ESPACE.l, marginBottom: ESPACE.m + 2 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titre: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s },
  icone: { width: 32, height: 32, borderRadius: RAYON.petit, alignItems: 'center', justifyContent: 'center' },
  titreTexte: { fontSize: TEXTE.normal, fontWeight: '700' },
  formule: { paddingHorizontal: ESPACE.s, paddingVertical: 3, borderRadius: 6 },
  formuleTexte: { fontSize: TEXTE.mini, fontWeight: '800' },
  solde: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginVertical: ESPACE.m },
  montant: { fontSize: TEXTE.grand, fontWeight: '900', letterSpacing: -0.5 },
  devise: { fontSize: TEXTE.corps, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: ESPACE.s, borderTopWidth: 1, paddingTop: ESPACE.m },
  bouton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: RAYON.moyen, gap: 6 },
  boutonTexte: { fontSize: TEXTE.secondaire, fontWeight: '700' },
});
