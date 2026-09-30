// Styles partagés des étapes de l'assistant de réservation (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  pile: { gap: 14 },
  rangee: { flexDirection: 'row', gap: ESPACE.s + 2 },
  libelle: { fontSize: TEXTE.secondaire, fontWeight: '700', marginBottom: 6 },
  // Option choisie : fond légèrement teinté de la couleur principale
  choisi: { backgroundColor: 'rgba(2, 132, 199, 0.08)' },
  ligneBordee: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, borderWidth: 1.5, gap: ESPACE.s + 2 },
  ligneBordeeTexte: { fontSize: TEXTE.normal, fontWeight: '700', flex: 1 },
});
