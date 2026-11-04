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
      <Ionicons name={icone} size={52} color={theme.textSub} />
      <Text style={[s.videTexte, { color: theme.textMuted }]}>{tr(texte)}</Text>
    </View>
  );
}

export default function ListeMissions({ reservations, chargement, actions }) {
  const { theme } = useTheme();
  const [onglet, setOnglet] = useState('demandes');
  const { demandes, attentePaiement, enCours, historique } = reservations;
  const onglets = [
    { id: 'demandes', label: tr('Nouvelles'), icone: 'mail-unread', nombre: demandes.length + attentePaiement.length },
    { id: 'active', label: tr('En cours'), icone: 'construct', nombre: enCours.length },
    { id: 'archive', label: tr('Finies'), icone: 'checkmark-done', nombre: historique.length },
  ];

  return (
    <>
      <Text style={[commun.titreBloc, s.titre, { color: theme.textMain }]}>{tr('Mes missions')}</Text>
      <View style={s.onglets}>
        {onglets.map((o) => {
          const actif = onglet === o.id;
          return (
            <TouchableOpacity
              key={o.id}
              style={[s.onglet, actif ? s.ongletActif : { borderColor: theme.border, backgroundColor: theme.card }]}
              onPress={() => setOnglet(o.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: actif }}
            >
              <Ionicons name={o.icone} size={26} color={actif ? '#ffffff' : theme.primary} />
              <Text style={[s.ongletTexte, actif ? s.blanc : { color: theme.textMain }]}>{o.label}</Text>
              {o.nombre > 0 && (
                <View style={[s.nombre, actif ? s.nombreActif : o.id === 'demandes' ? s.nombreUrgent : { backgroundColor: theme.textSub }]}>
                  <Text style={[s.nombreTexte, actif ? s.nombreTexteActif : s.blanc]}>{o.nombre}</Text>
                </View>
              )}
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
                  <Text style={[commun.libelleSection, { color: ETAT.attention }]}>{tr('Nouvelles demandes : répondez vite')}</Text>
                )}
                {demandes.map((r) => <CarteDemande key={r.id} r={r} a={actions} />)}
                {attentePaiement.length > 0 && (
                  <Text style={[commun.libelleSection, s.sectionSuivante, { color: ETAT.info }]}>
                    {tr('Acceptées : en attente du client')}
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
  titre: { marginBottom: 10 },
  onglets: { flexDirection: 'row', gap: 8, marginBottom: ESPACE.m + 2 },
  onglet: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 76, borderRadius: RAYON.carte, borderWidth: 2 },
  ongletActif: { backgroundColor: '#047857', borderColor: '#047857' },
  ongletTexte: { fontWeight: '800', fontSize: TEXTE.normal },
  nombre: { position: 'absolute', top: 6, right: 6, minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  nombreActif: { backgroundColor: '#ffffff' },
  // Rouge seulement pour les nouvelles demandes (à traiter) ; gris sinon
  nombreUrgent: { backgroundColor: ETAT.danger },
  nombreTexte: { fontSize: TEXTE.petit, fontWeight: '900' },
  nombreTexteActif: { color: '#047857' },
  liste: { gap: 12, marginBottom: 22 },
  sectionSuivante: { marginTop: 6 },
  videTexte: { fontSize: TEXTE.corps, marginTop: ESPACE.s, textAlign: 'center' },
});
