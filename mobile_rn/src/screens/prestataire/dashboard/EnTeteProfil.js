/* Salutation, formule (PRO / ENTREPRISE) et disponibilité du prestataire. */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE, teinte } from '../../../theme/mesures';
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
        <Text style={[commun.titreBloc, { color: theme.textMain }]}>
          {tr('Bonjour,')} {prenom}
        </Text>
        {f && (
          <View style={[s.formule, { backgroundColor: f.couleur }]}>
            <Text style={s.formuleTexte}>{tr(f.label)}</Text>
          </View>
        )}
      </View>
      <Text style={[commun.texteSecondaire, s.sousTitre, { color: theme.textMuted }]}>{tr('Espace Prestataire Partner')}</Text>
      <View style={s.statuts}>
        {STATUT_ACTIVITE.map((st) => {
          const actif = statut === st.id;
          return (
            <TouchableOpacity
              key={st.id}
              style={[s.statut, { borderColor: actif ? st.color : theme.border, backgroundColor: actif ? teinte(st.color, 0.13) : theme.surface }]}
              onPress={() => !actif && onChangerStatut(st.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: actif }}
            >
              <View style={[s.point, { backgroundColor: st.color }]} />
              <Text style={[s.statutTexte, { color: actif ? st.color : theme.textMuted }]}>{tr(st.label)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  salutation: { gap: ESPACE.s, flexWrap: 'wrap' },
  sousTitre: { marginTop: 2, marginBottom: ESPACE.s + 2 },
  formule: { paddingHorizontal: ESPACE.s, paddingVertical: 2, borderRadius: RAYON.moyen },
  formuleTexte: { color: '#ffffff', fontSize: TEXTE.mini, fontWeight: '800' },
  statuts: { flexDirection: 'row', gap: 6 },
  statut: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 7, borderRadius: RAYON.moyen, borderWidth: 1, gap: 5 },
  point: { width: 8, height: 8, borderRadius: 4 },
  statutTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
});
