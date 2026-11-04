// Détails complets d'une réservation, avec les mêmes actions que sur la carte.
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { fmtDate, fmtMontant, getClientName, getPrestataireName, getStatusCfg, isCash } from '../../../utils/reservation';
import BarreProgression from './BarreProgression';
import { BandeauxInfo, SectionMedias } from './Medias';
import ActionsReservation from './ActionsReservation';
import commun from './styles';
import { tr } from '../../../i18n';

function BandeauStatut({ statut }) {
  const { theme } = useTheme();
  const cfg = getStatusCfg(statut);
  return (
    <View style={[s.statut, { backgroundColor: `${cfg.color}18`, borderColor: `${cfg.color}40` }]}>
      <Ionicons name={cfg.icon} size={26} color={cfg.color} />
      <View style={commun.flex}>
        <Text style={[s.statutTitre, { color: cfg.color }]}>{tr(cfg.label)}</Text>
        <Text style={[commun.texteSecondaire, s.espace2, { color: theme.textMuted }]}>{tr(cfg.desc)}</Text>
      </View>
    </View>
  );
}

function Informations({ r }) {
  const { theme } = useTheme();
  const lignes = [
    { icone: 'briefcase-outline', libelle: tr('Service'), valeur: r.service?.nom || tr('Général') },
    { icone: 'person-outline', libelle: tr('Prestataire'), valeur: getPrestataireName(r) },
    { icone: 'people-outline', libelle: tr('Client'), valeur: getClientName(r) },
    { icone: 'calendar-outline', libelle: tr('Date'), valeur: fmtDate(r.date_debut) || '—' },
    { icone: 'location-outline', libelle: tr('Lieu'), valeur: r.lieu || '—' },
    { icone: 'cash-outline', libelle: tr('Montant'), valeur: Number(r.montant) > 0 ? fmtMontant(r.montant) : tr('Sur devis — à confirmer') },
    {
      icone: 'card-outline',
      libelle: tr('Paiement'),
      valeur: isCash(r.moyen_paiement) ? tr('Espèces (en main propre)') : r.moyen_paiement || tr('Non spécifié'),
    },
  ];
  return (
    <View style={[commun.boite, { backgroundColor: theme.surface }]}>
      {lignes.map((l) => (
        <View key={l.icone} style={[s.ligne, { borderBottomColor: theme.border }]}>
          <Ionicons name={l.icone} size={16} color={ETAT.succes} />
          <View style={commun.flex}>
            <Text style={[commun.libelle, { color: theme.textSub }]}>{l.libelle}</Text>
            <Text style={[s.valeur, { color: theme.textMain }]}>{l.valeur}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Transaction({ p }) {
  const { theme } = useTheme();
  const lignes = [
    ['Statut', (p.statut || 'confirmé').toUpperCase()],
    ['Méthode', p.methode || tr('Mobile Money')],
    ['Référence', p.transaction_ref],
    ['Numéro payeur', p.numero_client],
    ['Date', p.date_paiement ? new Date(p.date_paiement).toLocaleString('fr-FR') : null],
  ].filter(([, v]) => !!v);
  return (
    <View style={[commun.boite, { backgroundColor: theme.surface }]}>
      <Text style={[commun.libelle, s.titreBoite, { color: theme.textSub }]}>{tr('DÉTAILS DE LA TRANSACTION')}</Text>
      {lignes.map(([k, v]) => {
        const couleurStatut = p.statut === 'confirme' ? ETAT.succes : ETAT.attention;
        return (
          <View key={k} style={s.cleValeur}>
            <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{tr(k)} :</Text>
            <Text style={[s.valeurTransaction, { color: k === 'Statut' ? couleurStatut : theme.textMain }]}>{v}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** actions : props transmises à ActionsReservation (resa, navigation, ouvrir, onGps, onFermerDetails). */
export default function FenetreDetails({ reservation: r, onFermer, onMedia, actions }) {
  const { theme } = useTheme();
  return (
    <Fenetre
      visible={!!r}
      titre={tr('Détails de la réservation')}
      sousTitre={r ? `${tr('Réf :')} ${r.reference}` : null}
      onFermer={onFermer}
    >
      {r && (
        <>
          <ScrollView style={s.defilement} contentContainerStyle={s.contenu}>
            <BandeauStatut statut={r.statut} />
            {/* La phrase d'état est déjà dans le bandeau au-dessus */}
            <BarreProgression statut={r.statut} moyenPaiement={r.moyen_paiement} client={false} />
            <Informations r={r} />
            {!!r.paiement_details && <Transaction p={r.paiement_details} />}
            {!!r.notes && (
              <View style={[commun.boite, { backgroundColor: theme.surface }]}>
                <Text style={[commun.libelle, s.titreCourt, { color: theme.textSub }]}>{tr('DESCRIPTION')}</Text>
                <Text style={[s.notes, { color: theme.textMain }]}>{r.notes}</Text>
              </View>
            )}
            {r.statut === 'en_litige' && !!r.litige_motif && (
              <View style={[commun.boite, s.litige]}>
                <Text style={[commun.libelle, s.titreCourt, s.litigeTitre]}>{tr('LITIGE')}</Text>
                <Text style={[s.litigeMotif, { color: theme.textMain }]}>{r.litige_motif}</Text>
                {!!r.litige_description && (
                  <Text style={[commun.texteSecondaire, s.espace4, { color: theme.textMuted }]}>{r.litige_description}</Text>
                )}
              </View>
            )}
            <SectionMedias item={r} onOuvrir={onMedia} />
            <BandeauxInfo item={r} />
          </ScrollView>
          <View style={[commun.actions, { borderTopColor: theme.border }]}>
            <ActionsReservation item={r} compact={false} {...actions} />
          </View>
        </>
      )}
    </Fenetre>
  );
}

const s = StyleSheet.create({
  defilement: { maxHeight: 480 },
  contenu: { gap: ESPACE.m, paddingBottom: 6 },
  statut: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.m, padding: 14, borderRadius: 14, borderWidth: 1 },
  statutTitre: { fontWeight: '800', fontSize: 14 },
  espace2: { marginTop: 2 },
  espace4: { marginTop: ESPACE.xs },
  ligne: { flexDirection: 'row', gap: ESPACE.s + 2, paddingVertical: ESPACE.s, borderBottomWidth: StyleSheet.hairlineWidth },
  valeur: { fontSize: TEXTE.normal, fontWeight: '600', marginTop: 1 },
  titreBoite: { marginBottom: ESPACE.s },
  titreCourt: { marginBottom: ESPACE.xs },
  cleValeur: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  valeurTransaction: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  notes: { fontSize: TEXTE.normal, lineHeight: 19 },
  litige: { backgroundColor: 'rgba(180,83,9,0.1)', borderRadius: RAYON.champ },
  litigeTitre: { color: '#b45309' },
  litigeMotif: { fontSize: TEXTE.normal, fontWeight: '700' },
});
