/* Historique des demandes de retrait. */
import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, TEXTE, teinte } from '../../../theme/mesures';
import { fmtMontant } from '../../../utils/reservation';
import { dateCourte } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';

const ETATS = {
  validee: { label: 'Validée', couleur: ETAT.succes },
  rejetee: { label: 'Rejetée', couleur: ETAT.danger },
};

export default function FenetreHistoriqueRetraits({ visible, retraits, onFermer }) {
  const { theme } = useTheme();
  return (
    <Fenetre visible={visible} titre={tr('Historique des retraits')} onFermer={onFermer}>
      <ScrollView contentContainerStyle={s.liste}>
        {retraits.length === 0 ? (
          <View style={s.vide}>
            <Ionicons name="wallet-outline" size={32} color={theme.textSub} />
            <Text style={[s.videTexte, { color: theme.textSub }]}>{tr('Aucun retrait effectué.')}</Text>
          </View>
        ) : (
          retraits.map((r) => {
            const e = ETATS[r.statut] || { label: tr('En attente'), couleur: ETAT.attention };
            return (
              <View key={r.id} style={[s.ligne, { backgroundColor: theme.surface }]}>
                <View style={s.texte}>
                  <Text style={[s.montant, { color: theme.textMain }]}>{fmtMontant(r.montant)}</Text>
                  <Text style={[s.details, { color: theme.textSub }]}>
                    {String(r.methode || '').toUpperCase()} · {r.numero_paiement} · {dateCourte(r.date_demande)}
                  </Text>
                  {!!r.notes_admin && <Text style={[s.details, s.note, { color: theme.textMuted }]}>{r.notes_admin}</Text>}
                </View>
                <View style={[commun.pastille, { backgroundColor: teinte(e.couleur, 0.13) }]}>
                  <Text style={[commun.pastilleTexte, { color: e.couleur }]}>{tr(e.label)}</Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  liste: { gap: ESPACE.s + 2 },
  vide: { alignItems: 'center', paddingVertical: 30 },
  videTexte: { marginTop: ESPACE.s },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, padding: ESPACE.m, borderRadius: 14 },
  texte: { flex: 1 },
  montant: { fontWeight: '800', fontSize: 14 },
  details: { fontSize: TEXTE.petit, marginTop: 2 },
  note: { fontStyle: 'italic' },
});

