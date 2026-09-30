// Styles partagés de la recherche d'artisan (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  flex: { flex: 1 },
  espaceHaut: { marginTop: ESPACE.l },
  carte: { borderRadius: 18, borderWidth: 1, padding: ESPACE.l },
  carteSuivante: { marginTop: 14 },
  titreCarte: { fontSize: 14, fontWeight: '700' },
  sousTexte: { fontSize: TEXTE.secondaire, marginTop: 2 },
  boutonPlein: { alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.m, borderRadius: RAYON.champ },
  boutonPleinTexte: { color: '#ffffff', fontWeight: '800' },
  boutonContour: { alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1 },
  boutonContourTexte: { fontWeight: '700' },
  resultat: { alignItems: 'center', padding: 24, borderRadius: ESPACE.xl, borderWidth: 1 },
  resultatTitre: { fontSize: 16, fontWeight: '800' },
});
