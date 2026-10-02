// Blocs de « Ma formule » : formule actuelle et portefeuille, explication du modèle
// (la carte de formule est partagée : components/CarteFormule).
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { NOM_PLAN } from './constantes';
import { tr } from '../../../i18n';

const milliers = (n) => Number(n || 0).toLocaleString('fr-FR');

export function PlanActuel({ etat, seuil, onRecharger }) {
  const { theme } = useTheme();
  const solde = Number(etat.solde || 0);
  const negatif = solde < 0;
  const couleurSolde = negatif ? (etat.portefeuille_bloque ? ETAT.danger : ETAT.attention) : ETAT.succes;
  return (
    <View style={[s.carte, s.planActuel, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.entete}>
        <View style={s.flex}>
          <Text style={[s.etiquette, { color: theme.textMuted }]}>{tr('MA FORMULE')}</Text>
          <Text style={[s.titre, { color: theme.textMain }]}>{tr(NOM_PLAN[etat.formule] || 'Essentiel')}</Text>
          {!!etat.formule_expiration && (
            <Text style={[s.expiration, { color: theme.textMuted }]}>
              {tr('Active jusqu’au {0}', [new Date(etat.formule_expiration).toLocaleDateString('fr-FR')])}
            </Text>
          )}
        </View>
        <View style={s.droite}>
          <Text style={[s.etiquette, { color: theme.textMuted }]}>{tr('PORTEFEUILLE')}</Text>
          <Text style={[s.prix, { color: couleurSolde }]}>
            {milliers(solde)} {tr('FCFA')}
          </Text>
        </View>
      </View>
      {negatif && (
        <View style={[s.alerte, { backgroundColor: teinte(couleurSolde, 0.12) }]}>
          <Ionicons name={etat.portefeuille_bloque ? 'lock-closed' : 'information-circle'} size={16} color={couleurSolde} />
          <Text style={[s.alerteTexte, { color: theme.textMain }]}>
            {etat.portefeuille_bloque
              ? tr('Portefeuille sous {0} FCFA : rechargez-le pour accepter de nouveaux travaux.', [milliers(seuil)])
              : tr('Commissions de vos ventes payées en espèces. Rechargez avant {0} FCFA pour continuer à recevoir du travail.', [milliers(seuil)])}
          </Text>
        </View>
      )}
      <TouchableOpacity style={s.recharger} onPress={onRecharger}>
        <Ionicons name="wallet" size={16} color="#ffffff" />
        <Text style={s.rechargerTexte}>{tr('Recharger mon portefeuille')}</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Comment la plateforme se rémunère : clair et court. */
export function CommentCaMarche({ offre }) {
  const { theme } = useTheme();
  const lignes = [
    ['gift-outline', tr('Utiliser l’application est gratuit : vous ne payez que sur ce que vous gagnez.')],
    ['cash-outline', tr('Paiement Mobile Money : la commission est retenue avant le versement sur votre portefeuille.')],
    ['wallet-outline', tr('Paiement en espèces : la commission est prise sur votre portefeuille, à recharger par Mobile Money.')],
    ['bicycle-outline', tr('Livraisons et courses : vous gardez {0} % du prix, sans abonnement.', [100 - (offre?.commission_course || 15)])],
  ];
  return (
    <View style={[s.carte, s.explication, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Text style={[s.titre, { color: theme.textMain }]}>{tr('Comment ça marche')}</Text>
      {lignes.map(([icone, texte]) => (
        <View key={icone} style={s.ligne}>
          <Ionicons name={icone} size={18} color={theme.primary} />
          <Text style={[s.ligneTexte, { color: theme.textMuted }]}>{texte}</Text>
        </View>
      ))}
    </View>
  );
}

/** Dossier entreprise : en cours, refusé ou vérifié. */
export function EtatEntreprise({ etat, onOuvrir }) {
  const { theme } = useTheme();
  if (!etat || etat.entreprise_statut === 'aucun') return null;
  const infos = {
    en_cours: ['time-outline', ETAT.attention, tr('Dossier entreprise en cours de vérification.')],
    verifiee: ['shield-checkmark', '#7c3aed', tr('{0} : entreprise vérifiée.', [etat.raison_sociale])],
    rejetee: ['alert-circle', ETAT.danger, tr('Dossier refusé : {0}', [etat.motif_rejet_entreprise || ''])],
  }[etat.entreprise_statut];
  if (!infos) return null;
  return (
    <TouchableOpacity
      disabled={etat.entreprise_statut !== 'rejetee'}
      onPress={onOuvrir}
      style={[s.alerte, s.entreprise, { backgroundColor: teinte(infos[1], 0.12) }]}
    >
      <Ionicons name={infos[0]} size={16} color={infos[1]} />
      <Text style={[s.alerteTexte, { color: theme.textMain }]}>{infos[2]}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  carte: { borderRadius: ESPACE.xl, borderWidth: 1, padding: 18 },
  planActuel: { marginBottom: ESPACE.l },
  explication: { marginBottom: ESPACE.l, gap: ESPACE.s },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: ESPACE.s },
  droite: { alignItems: 'flex-end' },
  etiquette: { fontSize: TEXTE.petit, fontWeight: '700' },
  titre: { fontSize: 16, fontWeight: '800' },
  expiration: { fontSize: TEXTE.secondaire, marginTop: 2 },
  prix: { fontSize: TEXTE.corps, fontWeight: '800' },
  alerte: { flexDirection: 'row', gap: ESPACE.s, alignItems: 'flex-start', padding: ESPACE.m, borderRadius: RAYON.champ, marginBottom: ESPACE.m },
  alerteTexte: { flex: 1, fontSize: TEXTE.secondaire, lineHeight: 18 },
  entreprise: { marginBottom: ESPACE.l },
  ligne: { flexDirection: 'row', gap: ESPACE.s, alignItems: 'flex-start' },
  ligneTexte: { flex: 1, fontSize: TEXTE.normal, lineHeight: 19 },
  recharger: { flexDirection: 'row', gap: ESPACE.s, paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: ETAT.succes },
  rechargerTexte: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
});
