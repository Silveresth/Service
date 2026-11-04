/* Suivi d'une réservation en pictogrammes, comme pour suivre un colis :
   envoyée → (à payer) → acceptée → travail en cours → terminé.
   L'étape en cours est la plus grande ; la phrase en dessous dit où en est la demande.
   Annulée ou refusée : une seule pastille rouge avec la phrase. */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { getStatusCfg, isCash } from '../../../utils/reservation';
import { tr } from '../../../i18n';

const ETAPES = [
  { statut: 'en_attente', icone: 'paper-plane', libelle: 'Envoyée' },
  { statut: 'en_attente_paiement', icone: 'cash', libelle: 'À payer' },
  { statut: 'confirmee', icone: 'thumbs-up', libelle: 'Acceptée' },
  { statut: 'en_cours', icone: 'construct', libelle: 'En cours' },
  { statut: 'terminee', icone: 'checkmark-done', libelle: 'Terminé' },
];

/** client : la phrase sous la frise est écrite pour le client (l'artisan voit la frise seule). */
export default function BarreProgression({ statut, moyenPaiement, client = true }) {
  const { theme } = useTheme();
  const cfg = getStatusCfg(statut);

  if (['annulee', 'refusee', 'en_litige'].includes(statut)) {
    return (
      <View style={[s.phrase, { backgroundColor: teinte(cfg.color, 0.12), borderColor: cfg.color }]}>
        <Ionicons name={cfg.icon} size={30} color={cfg.color} />
        <Text style={[s.phraseTexte, { color: theme.textMain }]}>{cfg.desc || cfg.label}</Text>
      </View>
    );
  }

  // Paiement en espèces : pas d'étape « À payer » dans l'application
  const etapes = ETAPES.filter((e) => e.statut !== 'en_attente_paiement' || statut === 'en_attente_paiement' || !isCash(moyenPaiement));
  const actuelle = Math.max(0, etapes.findIndex((e) => e.statut === statut));
  // 4 étapes (espèces) : plus de place pour les mots
  const largeur = etapes.length > 4 ? 60 : 76;

  return (
    <View style={s.bloc}>
      <View style={s.frise}>
        {etapes.map((e, i) => {
          const faite = i < actuelle;
          const enCours = i === actuelle;
          let fond = theme.surface;
          if (enCours) fond = theme.primary;
          else if (faite) fond = theme.primaryGlow;
          let couleurIcone = theme.textSub;
          if (enCours) couleurIcone = '#ffffff';
          else if (faite) couleurIcone = theme.primary;
          return (
            <React.Fragment key={e.statut}>
              {i > 0 && <View style={[s.trait, { backgroundColor: i <= actuelle ? theme.primary : theme.border }]} />}
              <View style={[s.etape, { width: largeur }]}>
                <View style={[s.rond, enCours && s.rondEnCours, { backgroundColor: fond, borderColor: i <= actuelle ? theme.primary : theme.border }]}>
                  <Ionicons name={faite ? 'checkmark' : e.icone} size={enCours ? 28 : 20} color={couleurIcone} />
                </View>
                <Text style={[s.libelle, { color: enCours ? theme.textMain : theme.textMuted }, enCours && s.gras]} numberOfLines={2}>
                  {tr(e.libelle)}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
      {client && !!cfg.desc && (
        <View style={[s.phrase, { backgroundColor: theme.primaryGlow, borderColor: theme.primary }]}>
          <Ionicons name={cfg.icon} size={28} color={theme.primary} />
          <Text style={[s.phraseTexte, { color: theme.textMain }]}>{cfg.desc}</Text>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  bloc: { marginTop: 14, gap: 12 },
  frise: { flexDirection: 'row', alignItems: 'flex-start' },
  etape: { alignItems: 'center', gap: 4 },
  rond: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  rondEnCours: { width: 52, height: 52, borderRadius: 26, marginTop: 0 },
  trait: { flex: 1, height: 4, borderRadius: 2, marginTop: 24 },
  libelle: { fontSize: TEXTE.petit, textAlign: 'center' },
  gras: { fontWeight: '700' },
  phrase: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: RAYON.carte, borderWidth: 1.5, marginTop: 2 },
  phraseTexte: { flex: 1, fontSize: TEXTE.corps, fontWeight: '700', lineHeight: 24 },
});

