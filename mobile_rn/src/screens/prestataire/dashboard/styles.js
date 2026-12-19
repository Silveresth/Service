// Styles partagés du tableau de bord prestataire (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  // Blocs
  bloc: { borderRadius: RAYON.carte, borderWidth: 1, padding: ESPACE.m + 2, marginBottom: ESPACE.m + 2 },
  ligne: { flexDirection: 'row', alignItems: 'center' },
  ligneEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pastille: { paddingHorizontal: ESPACE.s, paddingVertical: 3, borderRadius: RAYON.petit, alignItems: 'center' },
  pastilleTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  titreBloc: { fontSize: 16, fontWeight: '800' },
  texteSecondaire: { fontSize: TEXTE.secondaire },
  vide: { borderRadius: RAYON.carte, borderWidth: 1, padding: ESPACE.xxl, alignItems: 'center' },
  libelleSection: { fontSize: TEXTE.petit, fontWeight: '800', letterSpacing: 0.4 },

  // Formulaires des fenêtres
  libelleChamp: { fontSize: TEXTE.secondaire, fontWeight: '700', marginBottom: 6 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, height: 44, fontSize: 14 },
  zoneTexte: { borderWidth: 1.5, borderRadius: RAYON.champ, padding: ESPACE.m, fontSize: TEXTE.normal, height: 80, textAlignVertical: 'top' },
  choix: { flex: 1, paddingVertical: ESPACE.s + 2, borderRadius: RAYON.moyen, borderWidth: 1.5, alignItems: 'center' },
  boutonValider: { paddingVertical: 13, borderRadius: RAYON.champ, alignItems: 'center', marginTop: 18 },
  boutonValiderTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
  boutonChoisir: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: ESPACE.m, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed' },

  // Vignettes (médias, portfolio)
  vignette: { width: 56, height: 56, borderRadius: RAYON.petit },
  vignetteIcone: { alignItems: 'center', justifyContent: 'center' },
  boiteMedias: { borderRadius: RAYON.champ, padding: ESPACE.m, marginTop: ESPACE.s + 2, marginBottom: ESPACE.m + 2 },
});
