/* Bas de la conversation : réponse en cours, puis saisie (texte, médias, note vocale)
   ou bandeau expliquant pourquoi le chat est fermé. */
import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { apercuMessage, formatSeconds } from './outils';
import { tr } from '../../../i18n';

function BarreReponse({ conv, nomCorrespondant }) {
  const { theme } = useTheme();
  const m = conv.reponseA;
  if (!m) return null;
  return (
    <View style={[s.reponse, { backgroundColor: theme.card, borderTopColor: theme.border }]}>
      <View style={[s.reponseCitation, { borderLeftColor: theme.primary }]}>
        <Text style={[s.reponseAuteur, { color: theme.primary }]}>
          {tr('Réponse à')} {conv.estAMoi(m) ? tr('vous-même') : m.sender?.first_name || m.sender?.username || nomCorrespondant}
        </Text>
        <Text style={[s.petit, { color: theme.textMuted }]} numberOfLines={1}>{apercuMessage(m)}</Text>
      </View>
      <TouchableOpacity onPress={() => conv.setReponseA(null)} accessibilityLabel={tr('Annuler la réponse')} style={s.fermer}>
        <Ionicons name="close" size={20} color={theme.textSub} />
      </TouchableOpacity>
    </View>
  );
}

function Verrou({ texte, couleur, fond, bordure }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.verrou, { marginBottom: insets.bottom + ESPACE.s, backgroundColor: fond, borderColor: bordure }]}>
      <Ionicons name="lock-closed" size={14} color={couleur} />
      <Text style={[s.verrouTexte, { color: couleur }]}>{texte}</Text>
    </View>
  );
}

function BarreEnregistrement({ vocal }) {
  const { theme } = useTheme();
  return (
    <View style={[s.enregistrement, { backgroundColor: theme.card }]}>
      <TouchableOpacity onPress={() => vocal.arreter(false)} style={s.jeter}>
        <Ionicons name="trash" size={18} color={ETAT.danger} />
      </TouchableOpacity>
      <View style={s.pointRouge} />
      <Text style={[s.duree, { color: theme.textMain }]}>
        {tr('Enregistrement vocal...')} {formatSeconds(vocal.secondes)}
      </Text>
      <TouchableOpacity onPress={() => vocal.arreter(true)} style={[s.rond40, s.vert]}>
        <Ionicons name="send" size={16} color="#ffffff" />
      </TouchableOpacity>
    </View>
  );
}

/** etat : 'verrouille' (pas encore confirmé), 'ferme' (terminé / annulé) ou 'ouvert'. */
export default function ZoneSaisie({ conv, vocal, etat, nomCorrespondant }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  if (etat === 'verrouille') {
    return (
      <>
        <BarreReponse conv={conv} nomCorrespondant={nomCorrespondant} />
        <Verrou
          texte={tr('Le chat sera disponible après confirmation de la réservation')}
          couleur={ETAT.attention}
          fond={teinte(ETAT.attention, 0.1)}
          bordure={teinte(ETAT.attention, 0.25)}
        />
      </>
    );
  }
  if (etat === 'ferme') {
    return (
      <>
        <BarreReponse conv={conv} nomCorrespondant={nomCorrespondant} />
        <Verrou texte={tr('Le chat est fermé pour les réservations terminées ou annulées')} couleur={theme.textSub} fond={theme.surface} bordure={theme.border} />
      </>
    );
  }

  const medias = [
    { icone: 'camera-outline', label: tr('Caméra'), onPress: () => conv.ouvrirCamera('photo') },
    { icone: 'videocam-outline', label: tr('Vidéo'), onPress: () => conv.ouvrirCamera('video') },
    { icone: 'image-outline', label: tr('Galerie'), onPress: conv.ouvrirGalerie },
  ];

  return (
    <>
      <BarreReponse conv={conv} nomCorrespondant={nomCorrespondant} />
      <View style={[s.zone, { backgroundColor: theme.headerBg, borderTopColor: theme.border, paddingBottom: insets.bottom + ESPACE.s }]}>
        {!vocal.enregistre && (
          <View style={s.medias}>
            {medias.map((b) => (
              <TouchableOpacity
                key={b.icone}
                style={[s.media, { backgroundColor: theme.surface, borderColor: theme.border }]}
                onPress={b.onPress}
                disabled={conv.envoi}
              >
                <Ionicons name={b.icone} size={15} color={theme.textMuted} />
                <Text style={[s.mediaTexte, { color: theme.textMuted }]}>{b.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {vocal.enregistre ? (
          <BarreEnregistrement vocal={vocal} />
        ) : (
          <View style={s.saisie}>
            <TextInput
              style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
              placeholder={tr('Écrivez un message...')}
              placeholderTextColor={theme.textSub}
              value={conv.texte}
              onChangeText={conv.setTexte}
              onSubmitEditing={conv.envoyerTexte}
              multiline
            />
            {conv.texte.trim() ? (
              <TouchableOpacity style={[s.rond42, s.vert]} onPress={conv.envoyerTexte} disabled={conv.envoi}>
                {conv.envoi ? <ActivityIndicator size="small" color="#ffffff" /> : <Ionicons name="send" size={16} color="#ffffff" />}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[s.rond42, { backgroundColor: theme.surface }]} onPress={vocal.demarrer} disabled={conv.envoi}>
                <Ionicons name="mic" size={18} color={theme.primary} />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  petit: { fontSize: TEXTE.secondaire },
  reponse: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: ESPACE.m, paddingVertical: ESPACE.s, borderTopWidth: 1, gap: ESPACE.s },
  reponseCitation: { flex: 1, borderLeftWidth: 3, paddingLeft: ESPACE.s },
  reponseAuteur: { fontSize: TEXTE.secondaire, fontWeight: '800' },
  fermer: { padding: 6 },
  verrou: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: ESPACE.l,
    marginTop: ESPACE.s,
    padding: ESPACE.m,
    borderRadius: 14,
    borderWidth: 1,
  },
  verrouTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  zone: { paddingHorizontal: ESPACE.m, paddingTop: ESPACE.s, borderTopWidth: 1 },
  medias: { flexDirection: 'row', justifyContent: 'flex-end', gap: ESPACE.s, marginBottom: ESPACE.s },
  media: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: ESPACE.m, paddingVertical: 6, borderRadius: RAYON.champ, borderWidth: 1 },
  mediaTexte: { fontSize: TEXTE.secondaire, fontWeight: '600' },
  saisie: { flexDirection: 'row', alignItems: 'flex-end', gap: ESPACE.s },
  champ: { flex: 1, borderWidth: 1.5, borderRadius: ESPACE.xl, paddingHorizontal: 14, paddingVertical: ESPACE.s + 2, minHeight: 42, maxHeight: 110, fontSize: 14 },
  rond42: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  rond40: { width: 40, height: 40, borderRadius: ESPACE.xl, alignItems: 'center', justifyContent: 'center' },
  vert: { backgroundColor: ETAT.succes },
  enregistrement: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ESPACE.s,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: teinte(ETAT.danger, 0.4),
    gap: ESPACE.s + 2,
  },
  pointRouge: { width: 10, height: 10, borderRadius: 5, backgroundColor: ETAT.danger },
  duree: { flex: 1, fontSize: TEXTE.normal, fontWeight: '700' },
  jeter: { width: 40, height: 40, borderRadius: ESPACE.xl, backgroundColor: teinte(ETAT.danger, 0.12), alignItems: 'center', justifyContent: 'center' },
});
