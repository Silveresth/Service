/* « Mon argent » : le solde en très grand, puis Retirer / Recharger / Historique. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { tr } from '../../../i18n';

export default function Portefeuille({ solde, formule, onRecharger, onRetrait, onHistorique }) {
  const { theme } = useTheme();
  const boutons = [
    { label: tr('Retirer'), icone: 'arrow-down-circle', fond: '#047857', onPress: onRetrait },
    { label: tr('Recharger'), icone: 'add-circle', fond: ETAT.bleu, onPress: onRecharger },
    { label: tr('Historique'), icone: 'time', fond: theme.surface, texte: theme.textMain, onPress: onHistorique },
  ];
  return (
    <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.entete}>
        <View style={s.titre}>
          <View style={[s.icone, { backgroundColor: theme.surface }]}>
            <Ionicons name="wallet" size={28} color={theme.primary} />
          </View>
          <Text style={[s.titreTexte, { color: theme.textMain }]}>{tr('Mon argent')}</Text>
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
            <Ionicons name={b.icone} size={28} color={b.texte || '#ffffff'} />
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
  icone: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  titreTexte: { fontSize: 21, fontWeight: '900' },
  formule: { paddingHorizontal: ESPACE.s + 2, paddingVertical: 4, borderRadius: 8 },
  formuleTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  solde: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginVertical: ESPACE.m },
  montant: { fontSize: 40, fontWeight: '900' },
  devise: { fontSize: 22, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: ESPACE.s, borderTopWidth: 1, paddingTop: ESPACE.m },
  bouton: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 80, borderRadius: RAYON.carte, gap: 4 },
  boutonTexte: { fontSize: TEXTE.normal, fontWeight: '800' },
});
