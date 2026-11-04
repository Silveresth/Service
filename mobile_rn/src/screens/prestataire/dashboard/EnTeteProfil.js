/* Salutation, formule (PRO / ENTREPRISE) et disponibilité du prestataire. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';
import { STATUT_ACTIVITE } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';

const FORMULES = { pro: { label: 'PRO', couleur: '#22c55e' }, entreprise: { label: 'ENTREPRISE', couleur: '#7c3aed' } };

export default function EnTeteProfil({ prenom, formule, statut, onChangerStatut }) {
  const { theme } = useTheme();
  const f = FORMULES[formule];
  return (
    <View style={[commun.bloc, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={[commun.ligne, s.salutation]}>
        <Text style={[s.bonjour, { color: theme.textMain }]}>
          {tr('Bonjour,')} {prenom} 👋
        </Text>
        {f && (
          <View style={[s.formule, { backgroundColor: f.couleur }]}>
            <Text style={s.formuleTexte}>{tr(f.label)}</Text>
          </View>
        )}
      </View>
      <Text style={[s.sousTitre, { color: theme.textMuted }]}>{tr('Aujourd’hui, vous êtes :')}</Text>
      <View style={s.statuts}>
        {STATUT_ACTIVITE.map((st) => {
          const actif = statut === st.id;
          const couleurTexte = actif ? '#ffffff' : theme.textMain;
          return (
            <TouchableOpacity
              key={st.id}
              style={[s.statut, { borderColor: actif ? st.color : theme.border, backgroundColor: actif ? st.color : theme.card }]}
              onPress={() => !actif && onChangerStatut(st.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: actif }}
            >
              <Ionicons name={st.icone} size={28} color={actif ? '#ffffff' : st.color} />
              <Text style={[s.statutTexte, { color: couleurTexte }]}>{tr(st.label)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  salutation: { gap: ESPACE.s, flexWrap: 'wrap' },
  bonjour: { fontSize: 24, fontWeight: '900' },
  sousTitre: { fontSize: TEXTE.corps, marginTop: 4, marginBottom: ESPACE.m },
  formule: { paddingHorizontal: ESPACE.s + 2, paddingVertical: 3, borderRadius: RAYON.moyen },
  formuleTexte: { color: '#ffffff', fontSize: TEXTE.petit, fontWeight: '800' },
  statuts: { flexDirection: 'row', gap: 8 },
  statut: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 80, borderRadius: RAYON.carte, borderWidth: 2, gap: 4 },
  statutTexte: { fontSize: TEXTE.normal, fontWeight: '800' },
});
