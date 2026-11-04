// Styles partagés du tableau de bord prestataire (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  // Blocs
  bloc: { borderRadius: RAYON.carte, borderWidth: 1, padding: ESPACE.m + 2, marginBottom: ESPACE.m + 2 },
  ligne: { flexDirection: 'row', alignItems: 'center' },
  ligneEntre: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pastille: { paddingHorizontal: ESPACE.s + 2, paddingVertical: 4, borderRadius: RAYON.petit, alignItems: 'center' },
  pastilleTexte: { fontSize: TEXTE.normal, fontWeight: '800' },
  titreBloc: { fontSize: 21, fontWeight: '900' },
  texteSecondaire: { fontSize: TEXTE.normal },
  vide: { borderRadius: RAYON.carte, borderWidth: 1, padding: ESPACE.xxl, alignItems: 'center' },
  libelleSection: { fontSize: TEXTE.corps, fontWeight: '900' },

  // Formulaires des fenêtres
  libelleChamp: { fontSize: TEXTE.corps, fontWeight: '800', marginBottom: 8 },
  champ: { borderWidth: 2, borderRadius: RAYON.champ, paddingHorizontal: 14, minHeight: 58, fontSize: TEXTE.corps },
  zoneTexte: { borderWidth: 2, borderRadius: RAYON.champ, padding: ESPACE.m, fontSize: TEXTE.corps, height: 100, textAlignVertical: 'top' },
  choix: { flex: 1, minHeight: 52, justifyContent: 'center', borderRadius: RAYON.champ, borderWidth: 2, alignItems: 'center' },
  boutonValider: { minHeight: 60, justifyContent: 'center', borderRadius: RAYON.carte, alignItems: 'center', marginTop: 18 },
  boutonValiderTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
  boutonChoisir: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: ESPACE.m, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed' },

  // Vignettes (médias, portfolio)
  vignette: { width: 76, height: 76, borderRadius: RAYON.champ },
  vignetteIcone: { alignItems: 'center', justifyContent: 'center' },
  boiteMedias: { borderRadius: RAYON.champ, padding: ESPACE.m, marginTop: ESPACE.s + 2, marginBottom: ESPACE.m + 2 },
});
