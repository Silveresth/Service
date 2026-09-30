// Styles partagés de l'écran Compte (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';

export default StyleSheet.create({
  // Blocs
  carte: { borderRadius: RAYON.grand, borderWidth: 1, padding: ESPACE.l, marginTop: 14 },
  enteteCarte: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titreCarte: { fontSize: TEXTE.corps, fontWeight: '800' },
  lien: { fontWeight: '700', fontSize: TEXTE.normal },
  texteSecondaire: { fontSize: TEXTE.secondaire },
  flex: { flex: 1 },

  // Contenu des fenêtres
  option: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: 14, borderWidth: 1, gap: ESPACE.m },
  optionLibelle: { fontSize: TEXTE.corps, fontWeight: '700', flex: 1 },
  ligneListe: { flexDirection: 'row', alignItems: 'center', paddingVertical: ESPACE.s + 2, borderBottomWidth: 1, gap: ESPACE.s + 2 },
  liste: { maxHeight: 380, marginTop: ESPACE.s + 2 },
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACE.s,
    borderWidth: 1,
    borderRadius: RAYON.champ,
    paddingVertical: ESPACE.m,
    marginTop: ESPACE.s + 2,
  },
});
