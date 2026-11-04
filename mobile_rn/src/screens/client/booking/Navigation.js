// En-tête de l'assistant (pictogrammes des étapes, question en grand, erreur) et
// boutons Retour / Continuer en bas de l'écran.
import React from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { NB_ETAPES, ETAPES } from './constantes';
import { tr } from '../../../i18n';

export function EnTeteEtape({ etape, service, erreur }) {
  const { theme } = useTheme();
  return (
    <>
      {/* Progression en pictogrammes : faite (coche), en cours (pleine), à venir (grise) */}
      <View style={s.progression}>
        {ETAPES.map((e, i) => {
          const n = i + 1;
          const faite = n < etape;
          const enCours = n === etape;
          let fond = theme.surface;
          if (enCours) fond = theme.primary;
          else if (faite) fond = theme.primaryGlow;
          return (
            <React.Fragment key={n}>
              {i > 0 && <View style={[s.trait, { backgroundColor: n <= etape ? theme.primary : theme.border }]} />}
              <View style={[s.pastille, { backgroundColor: fond, borderColor: n <= etape ? theme.primary : theme.border }]}>
                <Ionicons name={faite ? 'checkmark' : e.icone} size={24} color={enCours ? '#ffffff' : n <= etape ? theme.primary : theme.textSub} />
              </View>
            </React.Fragment>
          );
        })}
      </View>

      <Text style={[s.titre, { color: theme.textMain }]}>{tr(ETAPES[etape - 1].titre)}</Text>
      {!!(service?.nom || service?.titre) && (
        <Text style={[s.service, { color: theme.textMuted }]} numberOfLines={1}>
          {service?.nom || service?.titre}
        </Text>
      )}

      {!!erreur && (
        <View style={s.erreur} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={28} color={ETAT.danger} />
          <Text style={[s.erreurTexte, { color: theme.textMain }]}>{tr(erreur)}</Text>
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
      <TouchableOpacity
        style={[s.retour, { borderColor: theme.border, backgroundColor: theme.card }]}
        onPress={onPrecedent}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={tr('Retour')}
      >
        <Ionicons name="arrow-back" size={28} color={theme.textMain} />
      </TouchableOpacity>
      <TouchableOpacity
        style={[s.suivant, { backgroundColor: theme.primary }]}
        onPress={onSuivant}
        disabled={envoi}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        {envoi ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <Text style={s.suivantTexte}>{derniere ? tr('Envoyer ma demande') : tr('Continuer')}</Text>
            <Ionicons name={derniere ? 'paper-plane' : 'arrow-forward'} size={26} color="#ffffff" />
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  progression: { flexDirection: 'row', alignItems: 'center', marginBottom: 18 },
  pastille: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  trait: { flex: 1, height: 4, borderRadius: 2, marginHorizontal: 4 },
  titre: { fontSize: 28, fontWeight: '900' },
  service: { fontSize: TEXTE.normal, marginTop: 4, marginBottom: 4 },
  erreur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RAYON.carte,
    gap: 10,
    marginTop: 12,
    borderWidth: 2,
    borderColor: ETAT.danger,
    backgroundColor: teinte(ETAT.danger, 0.12),
  },
  erreurTexte: { fontSize: TEXTE.corps, fontWeight: '700', flex: 1, lineHeight: 24 },
  pied: { flexDirection: 'row', gap: 12, marginTop: 26 },
  retour: { width: 66, minHeight: 66, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  suivant: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 66, borderRadius: 18, gap: 10 },
  suivantTexte: { color: '#ffffff', fontSize: 21, fontWeight: '900' },
});
