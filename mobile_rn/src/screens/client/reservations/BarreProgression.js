// Avancement d'une réservation (étapes STEPS) ; statut affiché si annulée ou refusée.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, TEXTE } from '../../../theme/mesures';
import { STEPS, getStatusCfg } from '../../../utils/reservation';
import { tr } from '../../../i18n';

export default function BarreProgression({ statut }) {
  const { theme } = useTheme();
  const negatif = ['annulee', 'refusee'].includes(statut);
  const actuelle = STEPS.indexOf(statut);
  return (
    <View style={s.barre}>
      <View style={s.etapes}>
        {STEPS.map((etape, i) => {
          const faite = !negatif && i <= actuelle;
          const active = !negatif && i === actuelle;
          const couleurPoint = active ? ETAT.succes : ETAT.ciel;
          return (
            <React.Fragment key={etape}>
              <View style={[s.point, active && s.pointActif, { backgroundColor: faite ? couleurPoint : theme.border }]} />
              {i < STEPS.length - 1 && (
                <View style={[s.trait, { backgroundColor: faite && i < actuelle ? ETAT.ciel : theme.border }]} />
              )}
            </React.Fragment>
          );
        })}
      </View>
      {negatif && <Text style={s.negatif}>{tr(getStatusCfg(statut).label)}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  barre: { marginTop: ESPACE.m },
  etapes: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs },
  point: { width: 12, height: 12, borderRadius: 6 },
  pointActif: { width: 18 },
  trait: { flex: 1, height: 2, borderRadius: 1 },
  negatif: { color: ETAT.danger, fontSize: TEXTE.petit, marginTop: ESPACE.xs, fontWeight: '700' },
});
