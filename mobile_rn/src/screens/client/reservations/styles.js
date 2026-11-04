// Styles partagés de l'écran Réservations (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';

export default StyleSheet.create({
  flex: { flex: 1 },
  ligne: { flexDirection: 'row', alignItems: 'center' },
  texteSecondaire: { fontSize: TEXTE.normal },
  texteNormal: { fontSize: TEXTE.corps },

  // Encadrés
  boite: { padding: ESPACE.m, borderRadius: RAYON.champ },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700' },
  vide: { borderRadius: RAYON.grand, borderWidth: 1, padding: 32, alignItems: 'center', marginTop: ESPACE.xl },
  videTitre: { fontSize: 21, fontWeight: '900', marginTop: ESPACE.s + 2, textAlign: 'center' },
  videTexte: { fontSize: TEXTE.corps, textAlign: 'center', marginTop: ESPACE.xs, lineHeight: 25 },

  // Boutons
  boutonPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 56,
    paddingVertical: ESPACE.m,
    paddingHorizontal: 18,
    borderRadius: RAYON.champ,
  },
  boutonPrincipalTexte: { color: '#ffffff', fontWeight: '800', fontSize: TEXTE.corps },
  boutonSecondaire: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56, paddingVertical: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1.5 },
  boutonSecondaireTexte: { fontWeight: '800', fontSize: TEXTE.corps },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginTop: ESPACE.m, paddingTop: ESPACE.s + 2, borderTopWidth: 1 },
  danger: { backgroundColor: teinte(ETAT.danger, 0.1), borderWidth: 1, borderColor: teinte(ETAT.danger, 0.25) },

  // Formulaires des fenêtres
  libelleChamp: { fontSize: TEXTE.normal, fontWeight: '800', marginBottom: 6 },
  champ: { borderWidth: 2, borderRadius: RAYON.champ, paddingHorizontal: 14, minHeight: 56, fontSize: TEXTE.corps },
  erreurChamp: { color: ETAT.danger, fontSize: TEXTE.secondaire, marginTop: 6 },
  piedFenetre: { flexDirection: 'row', gap: ESPACE.s + 2, marginTop: 18 },
});
