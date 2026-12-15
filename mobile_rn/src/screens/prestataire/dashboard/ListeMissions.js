/* Onglets Demandes / En cours / Historique et leurs listes de réservations. */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import SkeletonList from '../../../components/Skeleton';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { CarteAttentePaiement, CarteDemande, CarteEnCours, CarteHistorique } from './CartesMission';
import commun from './styles';
import { tr } from '../../../i18n';

function Vide({ icone, texte }) {
  const { theme } = useTheme();
  return (
    <View style={[commun.vide, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <Ionicons name={icone} size={36} color={theme.textSub} />
      <Text style={[s.videTexte, { color: theme.textMuted }]}>{tr(texte)}</Text>
    </View>
  );
}

export default function ListeMissions({ reservations, chargement, actions }) {
  const { theme } = useTheme();
  const [onglet, setOnglet] = useState('demandes');
  const { demandes, attentePaiement, enCours, historique } = reservations;
  const onglets = [
    { id: 'demandes', label: tr('Demandes ({0})', [demandes.length + attentePaiement.length]) },
    { id: 'active', label: tr('En cours ({0})', [enCours.length]) },
    { id: 'archive', label: tr('Historique ({0})', [historique.length]) },
  ];

  return (
    <>
      <View style={[s.onglets, { backgroundColor: theme.card, borderColor: theme.border }]}>
        {onglets.map((o) => {
          const actif = onglet === o.id;
          return (
            <TouchableOpacity key={o.id} style={[s.onglet, actif && s.ongletActif]} onPress={() => setOnglet(o.id)} accessibilityRole="tab" accessibilityState={{ selected: actif }}>
              <Text style={[s.ongletTexte, actif ? s.blanc : { color: theme.textMuted }]}>{tr(o.label)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {chargement ? (
        <SkeletonList count={3} lines={2} />
      ) : (
        <View style={s.liste}>
          {onglet === 'demandes' &&
            (demandes.length === 0 && attentePaiement.length === 0 ? (
              <Vide icone="mail-open-outline" texte={tr('Aucune demande en attente.')} />
            ) : (
              <>
                {demandes.length > 0 && (
                  <Text style={[commun.libelleSection, { color: ETAT.attention }]}>{tr('NOUVELLES DEMANDES (')}{demandes.length})</Text>
                )}
                {demandes.map((r) => <CarteDemande key={r.id} r={r} a={actions} />)}
                {attentePaiement.length > 0 && (
                  <Text style={[commun.libelleSection, s.sectionSuivante, { color: ETAT.info }]}>
                    {tr('EN ATTENTE DE PAIEMENT CLIENT (')}{attentePaiement.length})
                  </Text>
                )}
                {attentePaiement.map((r) => <CarteAttentePaiement key={r.id} r={r} a={actions} />)}
              </>
            ))}

          {onglet === 'active' &&
            (enCours.length === 0 ? <Vide icone="briefcase-outline" texte={tr('Aucune mission active en cours.')} /> : enCours.map((r) => <CarteEnCours key={r.id} r={r} a={actions} />))}

          {onglet === 'archive' &&
            (historique.length === 0 ? <Vide icone="folder-outline" texte={tr('Aucune mission dans l\'historique.')} /> : historique.map((r) => <CarteHistorique key={r.id} r={r} />))}
        </View>
      )}
    </>
  );
}

const s = StyleSheet.create({
  blanc: { color: '#ffffff' },
  onglets: { flexDirection: 'row', borderRadius: 14, borderWidth: 1, padding: 4, gap: 4, marginBottom: ESPACE.m + 2 },
  onglet: { flex: 1, alignItems: 'center', paddingVertical: ESPACE.s + 2, borderRadius: RAYON.moyen },
  ongletActif: { backgroundColor: ETAT.succes },
  ongletTexte: { fontWeight: '800', fontSize: TEXTE.petit },
  liste: { gap: ESPACE.s + 2 },
  sectionSuivante: { marginTop: 4 },
  videTexte: { fontSize: TEXTE.normal, marginTop: ESPACE.s },
});
