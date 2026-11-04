// Dernière étape : tout ce qui sera envoyé, en images, puis le paiement. a = useAssistantReservation.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { RAYON, TEXTE } from '../../../theme/mesures';
import { GrandChoix, commun } from './composants';
import { CRENEAUX, MOYENS_PAIEMENT } from './constantes';
import { tr } from '../../../i18n';
import { nomPrestataire } from '../../../utils/reservation';

/** Une ligne du récapitulatif ; « Changer » (si onChanger) ramène à la question concernée. */
function Ligne({ icone, titre, valeur, onChanger }) {
  const { theme } = useTheme();
  return (
    <View style={[s.ligne, { borderBottomColor: theme.border }]}>
      <View style={[s.ligneIcone, { backgroundColor: theme.primaryGlow }]}>
        <Ionicons name={icone} size={28} color={theme.primary} />
      </View>
      <View style={s.flex}>
        <Text style={[s.ligneTitre, { color: theme.textMuted }]}>{titre}</Text>
        <Text style={[s.ligneValeur, { color: theme.textMain }]}>{valeur}</Text>
      </View>
      {!!onChanger && (
        <TouchableOpacity onPress={onChanger} style={s.changer} accessibilityRole="button" accessibilityLabel={`${tr('Changer')} : ${titre}`}>
          <Ionicons name="pencil" size={22} color={theme.primary} />
          <Text style={[s.changerTexte, { color: theme.primary }]}>{tr('Changer')}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function texteMoment(a) {
  if (a.quand === 'maintenant') return tr('Maintenant (urgent)');
  const creneau = CRENEAUX.find((c) => c.heure === a.heure);
  const moment = creneau ? `${tr(creneau.libelle)} (${a.heure.replace(':00', 'h')})` : a.heure;
  if (a.quand === 'aujourdhui') return `${tr('Aujourd’hui')}, ${moment}`;
  if (a.quand === 'demain') return `${tr('Demain')}, ${moment}`;
  const jour = new Date(`${a.date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${tr(jour)}, ${moment}`;
}

function texteProbleme(a) {
  const m = a.medias;
  const morceaux = [...a.problemes.map((p) => tr(p))];
  if (a.description.trim()) morceaux.push(`« ${a.description.trim()} »`);
  if (m.photos.length) morceaux.push(tr('{0} photo(s)', [m.photos.length]));
  if (m.video) morceaux.push(tr('1 vidéo'));
  if (m.voix) morceaux.push(tr('message vocal'));
  return morceaux.join(' · ');
}

export default function EtapeVerifier({ a }) {
  const { theme } = useTheme();
  return (
    <View style={commun.pile}>
      <View style={[s.recap, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Ligne icone="person" titre={tr('Artisan')} valeur={nomPrestataire(a.service?.prestataire, a.service?.nom || tr('Artisan'))} />
        <Ligne icone="construct" titre={tr('Problème')} valeur={texteProbleme(a)} onChanger={() => a.allerA(1)} />
        <Ligne
          icone={a.seDeplacer ? 'storefront' : 'home'}
          titre={tr('Où')}
          valeur={a.seDeplacer ? tr('Je vais à l’atelier') : `${tr('Chez moi')} : ${a.lieu}`}
          onChanger={() => a.allerA(2)}
        />
        <Ligne icone="time" titre={tr('Quand')} valeur={texteMoment(a)} onChanger={() => a.allerA(3)} />
      </View>

      <Text style={[commun.sousTitre, { color: theme.textMain }]}>{tr('Comment allez-vous payer ?')}</Text>
      {MOYENS_PAIEMENT.map((mp) => (
        <GrandChoix
          key={mp.id}
          icone={mp.icone}
          titre={tr(mp.label)}
          sous={tr(mp.sous)}
          choisi={a.moyenPaiement === mp.id}
          onPress={() => a.setMoyenPaiement(mp.id)}
        />
      ))}
      <View style={s.info}>
        <Ionicons name="shield-checkmark" size={24} color={theme.primary} />
        <Text style={[commun.aide, s.flex, { color: theme.textMuted }]}>{tr('Rien à payer maintenant. L’artisan vous dira son prix avant de commencer.')}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  recap: { borderRadius: RAYON.grand, borderWidth: 1.5, paddingHorizontal: 14 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1 },
  ligneIcone: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  ligneTitre: { fontSize: TEXTE.normal, fontWeight: '700' },
  ligneValeur: { fontSize: TEXTE.corps, fontWeight: '800', marginTop: 2, lineHeight: 24 },
  changer: { alignItems: 'center', minWidth: 60, minHeight: 48, justifyContent: 'center' },
  changerTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
});
