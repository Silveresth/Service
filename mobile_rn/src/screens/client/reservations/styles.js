// Styles partagés de l'écran Réservations (les couleurs viennent du thème)
import { StyleSheet } from 'react-native';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';

export default StyleSheet.create({
  flex: { flex: 1 },
  ligne: { flexDirection: 'row', alignItems: 'center' },
  texteSecondaire: { fontSize: TEXTE.secondaire },
  texteNormal: { fontSize: TEXTE.normal },

  // Encadrés
  boite: { padding: ESPACE.m, borderRadius: RAYON.champ },
  libelle: { fontSize: TEXTE.petit, fontWeight: '700' },
  vide: { borderRadius: RAYON.grand, borderWidth: 1, padding: 32, alignItems: 'center', marginTop: ESPACE.xl },
  videTitre: { fontSize: 16, fontWeight: '800', marginTop: ESPACE.s + 2, textAlign: 'center' },
  videTexte: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: ESPACE.xs },

  // Boutons
  boutonPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: ESPACE.m,
    paddingHorizontal: 18,
    borderRadius: RAYON.champ,
  },
  boutonPrincipalTexte: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  boutonSecondaire: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1 },
  boutonSecondaireTexte: { fontWeight: '700' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginTop: ESPACE.m, paddingTop: ESPACE.s + 2, borderTopWidth: 1 },
  danger: { backgroundColor: teinte(ETAT.danger, 0.1), borderWidth: 1, borderColor: teinte(ETAT.danger, 0.25) },

  // Formulaires des fenêtres
  libelleChamp: { fontSize: TEXTE.petit, fontWeight: '700', marginBottom: 6, letterSpacing: 0.4 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, height: 44, fontSize: 14 },
  erreurChamp: { color: ETAT.danger, fontSize: TEXTE.secondaire, marginTop: 6 },
  piedFenetre: { flexDirection: 'row', gap: ESPACE.s + 2, marginTop: 18 },
});
