// Carte d'une réservation dans la liste (appui : ouvre les détails).
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { fmtDate, fmtMontant, getClientName, getPrestataireName, isCash } from '../../../utils/reservation';
import BarreProgression from './BarreProgression';
import { BandeauxInfo, VignettesMedias } from './Medias';
import ActionsReservation from './ActionsReservation';
import commun from './styles';
import { tr } from '../../../i18n';

function Info({ icone, texte }) {
  const { theme } = useTheme();
  return (
    <View style={s.info}>
      <Ionicons name={icone} size={20} color={theme.primary} />
      <Text style={[s.infoTexte, { color: theme.textMain }]} numberOfLines={1}>{texte}</Text>
    </View>
  );
}

/** actions : props transmises à ActionsReservation (resa, navigation, ouvrir, onGps, onFermerDetails). */
export default function CarteReservation({ item, isClient, onOuvrir, onMedia, actions }) {
  const { theme } = useTheme();
  const date = fmtDate(item.date_debut);
  const autre = isClient ? getPrestataireName(item) : getClientName(item);
  const mp = item.moyen_paiement;

  return (
    <TouchableOpacity style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={onOuvrir} activeOpacity={0.85}>
      <View style={s.entete}>
        <View style={commun.flex}>
          <Text style={[s.service, { color: theme.textMain }]} numberOfLines={1}>{item.service?.nom || tr('Service général')}</Text>
          <Text style={[s.autre, { color: theme.textMuted }]}>{isClient ? tr('Artisan : {0}', [autre]) : tr('Client : {0}', [autre])}</Text>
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
      <BarreProgression statut={item.statut} moyenPaiement={item.moyen_paiement} client={isClient} />
      <BandeauxInfo item={item} />

      <View style={[commun.actions, { borderTopColor: theme.border }]}>
        <ActionsReservation item={item} compact {...actions} />
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  carte: { borderRadius: RAYON.grand, borderWidth: 1.5, padding: 16 },
  entete: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: ESPACE.s + 2, marginBottom: ESPACE.s + 2 },
  service: { fontSize: 20, fontWeight: '900' },
  autre: { fontSize: TEXTE.normal, fontWeight: '700', marginTop: 2 },
  details: { borderRadius: RAYON.champ, padding: ESPACE.m, gap: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  entre: { justifyContent: 'space-between' },
  infoTexte: { fontSize: TEXTE.normal, flex: 1 },
  montant: { color: ETAT.succes, fontWeight: '900', fontSize: TEXTE.corps },
  moyen: { fontSize: TEXTE.normal },
});
