/* Bulle d'un message : citation, texte (liens cliquables), note vocale, photo ou
   vidéo, heure et accusé ; séparateur de jour au-dessus du premier message du jour. */
import React from 'react';
import { View, Text, TouchableOpacity, Pressable, Linking, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AudioPlayerInline } from '../../../components/MediaLightbox';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { getMediaUrl } from '../../../utils/reservation';
import { formatTime, isVideoUrl, libelleJour } from './outils';
import { tr } from '../../../i18n';

const BLANC_DOUX = 'rgba(255,255,255,0.75)';

// Rend les URLs cliquables dans le texte
function TexteAvecLiens({ texte, style, couleurLien }) {
  const parts = texte.split(/(https?:\/\/[^\s]+)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <Text key={i} style={[s.lien, { color: couleurLien }]} onPress={() => Linking.openURL(part)}>
            {part}
          </Text>
        ) : (
          part
        )
      )}
    </Text>
  );
}

function Accuse({ m }) {
  const icone = m._enAttente ? 'cloud-offline-outline' : m._pending ? 'time-outline' : m.lu ? 'checkmark-done' : 'checkmark';
  const libelle = m._enAttente ? tr('Sera envoyé au retour du réseau') : m._pending ? tr('Envoi en cours') : m.lu ? tr('Lu') : tr('Envoyé');
  return <Ionicons name={icone} size={13} color={m.lu ? '#bae6fd' : BLANC_DOUX} accessibilityLabel={libelle} />;
}

/** Séparateur « Aujourd'hui », « Hier », « lundi 12 septembre »… */
export function SeparateurJour({ item, precedent }) {
  const { theme } = useTheme();
  const nouveauJour =
    !!item.date_envoi &&
    (!precedent?.date_envoi || new Date(precedent.date_envoi).toDateString() !== new Date(item.date_envoi).toDateString());
  if (!nouveauJour) return null;
  return (
    <View style={s.jour}>
      <Text style={[s.jourTexte, { backgroundColor: theme.surface, color: theme.textSub }]}>{libelleJour(item.date_envoi)}</Text>
    </View>
  );
}

export default function Bulle({ item, mine, moiId, nomCorrespondant, onAppuiLong, onCitation, onMedia }) {
  const { theme } = useTheme();
  const texte = item.supprime ? '' : item.contenu || item.message || '';
  const audio = item.supprime ? null : getMediaUrl(item.audio_url);
  const image = item.supprime ? null : getMediaUrl(item.image_url);
  const video = !!image && (item._isVideo || isVideoUrl(image));
  const cite = item.reponse_a;
  const espaceMedia = texte ? s.apresTexte : null;
  const couleurDouce = mine ? 'rgba(255,255,255,0.8)' : theme.textSub;

  return (
    <View style={[s.ligne, mine ? s.ligneMoi : s.ligneAutre]}>
      <Pressable
        onLongPress={() => !item._pending && onAppuiLong(item)}
        delayLongPress={300}
        accessibilityHint={tr('Appui long pour répondre, copier ou supprimer')}
        style={[
          s.bulle,
          item._pending && s.enCours,
          mine ? [s.bulleMoi, { backgroundColor: theme.primary }] : [s.bulleAutre, { backgroundColor: theme.card, borderColor: theme.border }],
        ]}
      >
        {!mine && <Text style={s.expediteur}>{item.sender?.first_name || item.sender?.username || nomCorrespondant}</Text>}

        {!!cite && (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => onCitation(cite.id)}
            style={[s.citation, mine ? s.citationMoi : { backgroundColor: theme.surface, borderLeftColor: theme.primary }]}
          >
            <Text style={[s.citationAuteur, mine ? s.blanc : { color: theme.primary }]} numberOfLines={1}>
              {cite.sender_id === moiId ? tr('Vous') : cite.sender_nom}
            </Text>
            <Text style={[s.citationTexte, mine ? s.blancCitation : { color: theme.textMuted }]} numberOfLines={2}>
              {cite.apercu}
            </Text>
          </TouchableOpacity>
        )}

        {item.supprime && (
          <View style={s.supprime}>
            <Ionicons name="ban-outline" size={14} color={couleurDouce} />
            <Text style={[s.supprimeTexte, { color: couleurDouce }]}>{tr('Ce message a été supprimé')}</Text>
          </View>
        )}

        {!!texte && (
          <TexteAvecLiens texte={tr(texte)} style={[s.texte, mine ? s.blanc : { color: theme.textMain }]} couleurLien={mine ? '#e0f2fe' : ETAT.ciel} />
        )}

        {!!audio && (
          <View style={espaceMedia}>
            <AudioPlayerInline url={audio} color={mine ? 'rgba(255,255,255,0.35)' : ETAT.succes} textColor={mine ? '#ffffff' : theme.textMain} />
          </View>
        )}

        {!!image &&
          (video ? (
            <TouchableOpacity style={[s.video, espaceMedia]} onPress={() => onMedia({ url: image, type: 'video' })}>
              <Ionicons name="play-circle" size={44} color="rgba(255,255,255,0.9)" />
              <Text style={s.videoTexte}>{tr('Vidéo')}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity activeOpacity={0.9} onPress={() => onMedia({ url: image, type: 'image' })}>
              <Image source={{ uri: image }} style={[s.image, espaceMedia]} contentFit="cover" />
            </TouchableOpacity>
          ))}

        <View style={s.pied}>
          <Text style={[s.heure, { color: mine ? BLANC_DOUX : theme.textSub }]}>{formatTime(item.date_envoi)}</Text>
          {mine && <Accuse m={item} />}
        </View>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  lien: { textDecorationLine: 'underline' },
  jour: { alignItems: 'center', marginVertical: ESPACE.s + 2 },
  jourTexte: { fontSize: TEXTE.petit, fontWeight: '700', paddingHorizontal: ESPACE.s + 2, paddingVertical: ESPACE.xs, borderRadius: RAYON.moyen, overflow: 'hidden' },
  ligne: { flexDirection: 'row', marginVertical: ESPACE.xs },
  ligneMoi: { justifyContent: 'flex-end' },
  ligneAutre: { justifyContent: 'flex-start' },
  bulle: { maxWidth: '82%', paddingHorizontal: ESPACE.m, paddingVertical: ESPACE.s + 2, borderRadius: RAYON.carte },
  bulleMoi: { borderBottomRightRadius: ESPACE.xs },
  bulleAutre: { borderWidth: 1, borderBottomLeftRadius: ESPACE.xs },
  enCours: { opacity: 0.7 },
  expediteur: { fontSize: TEXTE.petit, color: ETAT.ciel, fontWeight: '700', marginBottom: 3 },
  citation: { borderLeftWidth: 3, borderRadius: RAYON.petit, paddingHorizontal: ESPACE.s, paddingVertical: 5, marginBottom: 6 },
  citationMoi: { backgroundColor: 'rgba(0,0,0,0.15)', borderLeftColor: '#ffffff' },
  blanc: { color: '#ffffff' },
  blancCitation: { color: 'rgba(255,255,255,0.85)' },
  citationAuteur: { fontSize: TEXTE.petit, fontWeight: '800' },
  citationTexte: { fontSize: TEXTE.secondaire },
  supprime: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  supprimeTexte: { fontStyle: 'italic', fontSize: TEXTE.normal },
  texte: { fontSize: 14, lineHeight: 20 },
  apresTexte: { marginTop: ESPACE.s },
  image: { width: 200, height: 160, borderRadius: RAYON.moyen },
  video: { width: 200, height: 120, borderRadius: RAYON.moyen, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' },
  videoTexte: { color: '#ffffff', fontSize: TEXTE.petit, marginTop: ESPACE.xs, fontWeight: '700' },
  pied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: ESPACE.xs, marginTop: ESPACE.xs },
  heure: { fontSize: TEXTE.mini },
});
