// Styles partagés de l'écran Compte (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  // Blocs
  carte: { borderRadius: RAYON.grand, borderWidth: 1.5, paddingHorizontal: ESPACE.l, paddingVertical: ESPACE.s, marginTop: 10 },
  enteteCarte: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  titreCarte: { fontSize: 19, fontWeight: '900' },
  lien: { fontWeight: '800', fontSize: TEXTE.corps },
  texteSecondaire: { fontSize: TEXTE.normal },
  // Titre de rubrique au-dessus d'une carte
  rubrique: { fontSize: 21, fontWeight: '900', marginTop: 26 },
  flex: { flex: 1 },

  // Contenu des fenêtres
  option: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, minHeight: 64, borderRadius: RAYON.carte, borderWidth: 2, gap: ESPACE.m },
  optionLibelle: { fontSize: 19, fontWeight: '800', flex: 1 },
  ligneListe: { flexDirection: 'row', alignItems: 'center', paddingVertical: ESPACE.m, borderBottomWidth: 1, gap: ESPACE.s + 2 },
  liste: { maxHeight: 380, marginTop: ESPACE.s + 2 },
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACE.s,
    borderWidth: 2,
    borderRadius: RAYON.carte,
    minHeight: 58,
    marginTop: ESPACE.s + 2,
  },
});
