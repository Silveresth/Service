// Carte d'une réservation dans la liste (appui : ouvre les détails).
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { fmtDate, fmtMontant, getClientName, getPrestataireName, getStatusCfg, isCash } from '../../../utils/reservation';
import BarreProgression from './BarreProgression';
import { BandeauxInfo, VignettesMedias } from './Medias';
import ActionsReservation from './ActionsReservation';
import commun from './styles';
import { tr } from '../../../i18n';

function Info({ icone, texte }) {
  const { theme } = useTheme();
  return (
    <View style={s.info}>
      <Ionicons name={icone} size={14} color={ETAT.ciel} />
      <Text style={[s.infoTexte, { color: theme.textMain }]} numberOfLines={1}>{texte}</Text>
    </View>
  );
}

/** actions : props transmises à ActionsReservation (resa, navigation, ouvrir, onGps, onFermerDetails). */
export default function CarteReservation({ item, isClient, onOuvrir, onMedia, actions }) {
  const { theme } = useTheme();
  const cfg = getStatusCfg(item.statut);
  const date = fmtDate(item.date_debut);
  const autre = isClient ? getPrestataireName(item) : getClientName(item);
  const mp = item.moyen_paiement;

  return (
    <TouchableOpacity style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={onOuvrir} activeOpacity={0.85}>
      <View style={s.entete}>
        <View style={commun.flex}>
          <Text style={[s.service, { color: theme.textMain }]} numberOfLines={1}>{item.service?.nom || tr('Service général')}</Text>
          <Text style={s.autre}>{isClient ? tr('Artisan : {0}', [autre]) : tr('Client : {0}', [autre])}</Text>
        </View>
        <View style={[s.statut, { backgroundColor: `${cfg.color}18` }]}>
          <Ionicons name={cfg.icon} size={13} color={cfg.color} />
          <Text style={[s.statutTexte, { color: cfg.color }]}>{tr(cfg.label)}</Text>
        </View>
      </View>

      <View style={[s.details, { backgroundColor: theme.surface }]}>
        {!!date && <Info icone="calendar-outline" texte={date} />}
        {!!item.lieu && <Info icone="location-outline" texte={item.lieu} />}
        <View style={[s.info, s.entre]}>
          {Number(item.montant) > 0 ? (
            <Text style={s.montant}>{fmtMontant(item.montant)}</Text>
          ) : (
            <Text style={[commun.texteSecondaire, { color: theme.textMuted }]}>{tr('Sur devis')}</Text>
          )}
          {!!mp && <Text style={[s.moyen, { color: theme.textMuted }]}>{isCash(mp) ? tr('Espèces') : `${mp}`}</Text>}
        </View>
      </View>

      <VignettesMedias item={item} onOuvrir={onMedia} />
      <BarreProgression statut={item.statut} />
      <BandeauxInfo item={item} />

      <View style={[commun.actions, { borderTopColor: theme.border }]}>
        <ActionsReservation item={item} compact {...actions} />
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  carte: { borderRadius: RAYON.carte, borderWidth: 1, padding: 14 },
  entete: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: ESPACE.s + 2, marginBottom: ESPACE.s + 2 },
  service: { fontSize: 14, fontWeight: '800' },
  autre: { color: ETAT.ciel, fontSize: TEXTE.secondaire, fontWeight: '700', marginTop: 2 },
  statut: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: ESPACE.s, paddingVertical: ESPACE.xs, borderRadius: RAYON.petit, gap: ESPACE.xs },
  statutTexte: { fontSize: TEXTE.petit, fontWeight: '800' },
  details: { borderRadius: RAYON.champ, padding: ESPACE.s + 2, gap: 5 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  entre: { justifyContent: 'space-between' },
  infoTexte: { fontSize: TEXTE.secondaire, flex: 1 },
  montant: { color: ETAT.succes, fontWeight: '800', fontSize: TEXTE.normal },
  moyen: { fontSize: TEXTE.petit },
});
