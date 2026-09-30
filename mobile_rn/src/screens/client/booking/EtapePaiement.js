// Étape 5 de l'assistant : récapitulatif et moyen de paiement. a = useAssistantReservation.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';
import { Carte, commun } from './composants';
import { MOYENS_PAIEMENT } from './constantes';
import { tr } from '../../../i18n';

function Ligne({ libelle, valeur, couleur, derniere }) {
  const { theme } = useTheme();
  return (
    <View style={[s.ligne, !derniere && [s.ligneBordure, { borderBottomColor: theme.border }]]}>
      <Text style={[s.libelle, { color: theme.textSub }]}>{libelle}</Text>
      <Text style={[s.valeur, { color: couleur || theme.textMain }]} numberOfLines={2}>{valeur}</Text>
    </View>
  );
}

function Recapitulatif({ a }) {
  const { theme } = useTheme();
  const m = a.medias;
  const fichiers = `${m.photos.length} ${tr('photo(s)')}${m.video ? tr(', 1 vidéo') : ''}${m.voix ? tr(', note vocale') : ''}`;
  return (
    <Carte titre={tr('Récapitulatif de votre demande')}>
      <Ligne libelle={tr('Prestation')} valeur={a.service?.nom || a.service?.titre || tr('Dépannage')} />
      <Ligne
        libelle={tr('Type')}
        valeur={a.typeDemande === 'urgente' ? tr('Urgente') : tr('Planifiée — {0} à {1}', [a.date, a.heure])}
      />
      <Ligne libelle={tr('Problèmes')} valeur={a.problemes.length > 0 ? a.problemes.map((p) => tr(p)).join(', ') : tr('Description libre')} />
      <Ligne libelle={tr('Lieu')} valeur={a.seDeplacer ? tr('Déplacement chez le prestataire') : a.lieu} />
      <Ligne libelle={tr('Fichiers joints')} valeur={fichiers} couleur={theme.primary} derniere />
    </Carte>
  );
}

function MoyenPaiement({ a }) {
  const { theme } = useTheme();
  return (
    <Carte titre={tr('Moyen de paiement')} sousTitre={tr('Paiement protégé : l’artisan est payé une fois le travail terminé')}>
      <View style={s.moyens}>
        {MOYENS_PAIEMENT.map((mp) => {
          const choisi = a.moyenPaiement === mp.id;
          return (
            <TouchableOpacity
              key={mp.id}
              style={[s.moyen, { backgroundColor: theme.surface, borderColor: choisi ? theme.primary : theme.border }, choisi && commun.choisi]}
              onPress={() => a.setMoyenPaiement(mp.id)}
              activeOpacity={0.8}
            >
              <Ionicons name={choisi ? 'radio-button-on' : 'radio-button-off'} size={18} color={choisi ? theme.primary : theme.textSub} />
              <Text style={[s.moyenTexte, choisi && s.gras, { color: theme.textMain }]}>{tr(mp.label)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </Carte>
  );
}

export default function EtapePaiement({ a }) {
  return (
    <View style={commun.pile}>
      <Recapitulatif a={a} />
      <MoyenPaiement a={a} />
    </View>
  );
}

const s = StyleSheet.create({
  ligne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: ESPACE.s + 2 },
  ligneBordure: { borderBottomWidth: 1 },
  libelle: { fontSize: TEXTE.normal },
  valeur: { fontSize: TEXTE.normal, fontWeight: '800' },
  moyens: { gap: ESPACE.s + 2 },
  moyen: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1, gap: ESPACE.s + 2 },
  moyenTexte: { fontSize: TEXTE.normal, fontWeight: '600' },
  gras: { fontWeight: '800' },
});
