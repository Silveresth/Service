// Styles partagés des étapes de l'assistant de réservation (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  pile: { gap: 12 },
  rangee: { flexDirection: 'row', gap: 10 },
  sousTitre: { fontSize: 19, fontWeight: '800', marginTop: 14, marginBottom: 2 },
  aide: { fontSize: TEXTE.normal, lineHeight: 22 },
});
