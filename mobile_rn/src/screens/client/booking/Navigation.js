// En-tête (titre de l'étape, progression, erreur) et boutons Retour / Continuer de l'assistant.
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { NB_ETAPES, TITRES_ETAPES } from './constantes';
import { tr } from '../../../i18n';

const ETAPES = Array.from({ length: NB_ETAPES }, (_, i) => i + 1);

export function EnTeteEtape({ etape, service, erreur }) {
  const { theme } = useTheme();
  return (
    <>
      <View style={s.entete}>
        <View style={s.flex}>
          <Text style={[s.titre, { color: theme.textMain }]}>{tr(TITRES_ETAPES[etape - 1])}</Text>
          <Text style={[s.service, { color: theme.textSub }]}>{service?.nom || service?.titre || tr('Service sélectionné')}</Text>
        </View>
        <View style={[s.pastille, { backgroundColor: theme.surface }]}>
          <Text style={[s.pastilleTexte, { color: theme.primary }]}>
            {tr('Étape')} {etape} / {NB_ETAPES}
          </Text>
        </View>
      </View>

      <View style={s.progression}>
        {ETAPES.map((e) => (
          <View key={e} style={[s.segment, { backgroundColor: e <= etape ? theme.primary : theme.border }]} />
        ))}
      </View>

      {!!erreur && (
        <View style={s.erreur}>
          <Ionicons name="alert-circle" size={18} color={ETAT.danger} />
          <Text style={s.erreurTexte}>{tr(erreur)}</Text>
        </View>
      )}
    </>
  );
}

export function BoutonsEtapes({ etape, envoi, onPrecedent, onSuivant }) {
  const { theme } = useTheme();
  const derniere = etape === NB_ETAPES;
  return (
    <View style={s.pied}>
      {etape > 1 && (
        <TouchableOpacity style={[s.retour, { borderColor: theme.border }]} onPress={onPrecedent} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={18} color={theme.textMain} />
          <Text style={[s.retourTexte, { color: theme.textMain }]}>{tr('Retour')}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity style={[s.suivant, { backgroundColor: theme.primary }]} onPress={onSuivant} disabled={envoi} activeOpacity={0.85}>
        {envoi ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <Text style={s.suivantTexte}>{derniere ? tr('Confirmer la réservation') : tr('Continuer')}</Text>
            {!derniere && <Ionicons name="arrow-forward" size={18} color="#ffffff" />}
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: ESPACE.s + 2, gap: ESPACE.s },
  titre: { fontSize: 16, fontWeight: '800' },
  service: { fontSize: TEXTE.secondaire, marginTop: 2 },
  pastille: { paddingHorizontal: ESPACE.s + 2, paddingVertical: ESPACE.xs, borderRadius: RAYON.petit },
  pastilleTexte: { fontSize: TEXTE.secondaire, fontWeight: '800' },
  progression: { flexDirection: 'row', gap: 6, marginBottom: ESPACE.l },
  segment: { flex: 1, height: 4, borderRadius: 2 },
  erreur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ESPACE.m,
    borderRadius: RAYON.champ,
    gap: ESPACE.s,
    marginBottom: 14,
    backgroundColor: teinte(ETAT.danger, 0.12),
  },
  erreurTexte: { color: ETAT.danger, fontSize: TEXTE.normal, fontWeight: '600', flex: 1 },
  pied: { flexDirection: 'row', gap: ESPACE.s + 2, marginTop: 22 },
  retour: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: ESPACE.l,
    borderRadius: RAYON.champ,
    borderWidth: 1,
    gap: 6,
  },
  retourTexte: { fontSize: 14, fontWeight: '700' },
  suivant: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: RAYON.champ, gap: 6 },
  suivantTexte: { color: '#ffffff', fontSize: TEXTE.corps, fontWeight: '800' },
});
