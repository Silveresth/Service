/* Bulle d'un message, à la manière de WhatsApp : queue sur le premier message d'une suite,
   citation, texte (liens cliquables), note vocale, photo ou vidéo, heure et accusés (bleus une
   fois lus). Glisser la bulle vers la droite pour y répondre ; séparateur de jour au-dessus
   du premier message du jour. */
import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Pressable, Linking, Animated, PanResponder, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AudioPlayerInline } from '../../../components/MediaLightbox';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';
import { getMediaUrl } from '../../../utils/reservation';
import { formatTime, isVideoUrl, libelleJour, paletteChat } from './outils';
import { tr } from '../../../i18n';

const SEUIL_REPONSE = 64; // glissement (px) qui déclenche « Répondre »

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

function Accuse({ m, p }) {
  const icone = m._enAttente ? 'cloud-offline-outline' : m._pending ? 'time-outline' : m.lu ? 'checkmark-done' : 'checkmark';
  const libelle = m._enAttente ? tr('Sera envoyé au retour du réseau') : m._pending ? tr('Envoi en cours') : m.lu ? tr('Lu') : tr('Envoyé');
  return <Ionicons name={icone} size={18} color={m.lu ? p.lu : p.doux} accessibilityLabel={libelle} />;
}

/** Séparateur « Aujourd'hui », « Hier », « lundi 12 septembre »… */
export function SeparateurJour({ item, precedent }) {
  const { theme } = useTheme();
  const p = paletteChat(theme);
  const nouveauJour =
    !!item.date_envoi &&
    (!precedent?.date_envoi || new Date(precedent.date_envoi).toDateString() !== new Date(item.date_envoi).toDateString());
  if (!nouveauJour) return null;
  return (
    <View style={s.jour}>
      <Text style={[s.jourTexte, { backgroundColor: p.jour, color: p.doux }]}>{libelleJour(item.date_envoi)}</Text>
    </View>
  );
}

/** Glissement horizontal vers la droite : la bulle suit le doigt, puis « Répondre » au-delà du seuil. */
function useGlisserPourRepondre(actif, onRepondre) {
  const [dx] = useState(() => new Animated.Value(0));
  const gestes = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => actif && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderMove: (_, g) => dx.setValue(Math.max(0, Math.min(g.dx, SEUIL_REPONSE + 24))),
        onPanResponderRelease: (_, g) => {
          if (g.dx >= SEUIL_REPONSE) onRepondre();
          Animated.spring(dx, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
        },
        onPanResponderTerminate: () => Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [actif, onRepondre, dx]
  );
  return { dx, gestes };
}

export default function Bulle({ item, mine, premier, moiId, nomCorrespondant, onAppuiLong, onRepondre, onCitation, onMedia }) {
  const { theme } = useTheme();
  const p = paletteChat(theme);
  const texte = item.supprime ? '' : item.contenu || item.message || '';
  const audio = item.supprime ? null : getMediaUrl(item.audio_url);
  const image = item.supprime ? null : getMediaUrl(item.image_url);
  const video = !!image && (item._isVideo || isVideoUrl(image));
  const cite = item.reponse_a;
  const espaceMedia = texte || cite ? s.apresTexte : null;
  const fond = mine ? p.moi : p.autre;
  const couleurCite = cite?.sender_id === moiId ? p.vert : p.correspondant;
  const repondre = useMemo(() => () => onRepondre(item), [onRepondre, item]);
  const { dx, gestes } = useGlisserPourRepondre(!item._pending && !item.supprime, repondre);
  const opaciteIcone = dx.interpolate({ inputRange: [0, SEUIL_REPONSE], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <View style={[s.ligne, mine ? s.ligneMoi : s.ligneAutre, premier ? s.ligneDebut : null]}>
      <Animated.View style={[s.iconeReponse, { opacity: opaciteIcone, backgroundColor: p.jour }]}>
        <Ionicons name="arrow-undo" size={16} color={p.doux} />
      </Animated.View>
      <Animated.View style={[s.glisse, mine ? s.glisseMoi : null, { transform: [{ translateX: dx }] }]} {...gestes.panHandlers}>
        <Pressable
          onLongPress={() => !item._pending && onAppuiLong(item)}
          delayLongPress={300}
          accessibilityHint={tr('Appui long pour répondre, copier ou supprimer')}
          style={[
            s.bulle,
            item._pending && s.enCours,
            { backgroundColor: fond },
            premier && (mine ? s.coinMoi : s.coinAutre),
          ]}
        >
          {premier && <View style={[s.queue, mine ? [s.queueMoi, { borderTopColor: fond }] : [s.queueAutre, { borderTopColor: fond }]]} />}

          {!!cite && (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => onCitation(cite.id)}
              style={[s.citation, { backgroundColor: p.citation, borderLeftColor: couleurCite }]}
            >
              <Text style={[s.citationAuteur, { color: couleurCite }]} numberOfLines={1}>
                {cite.sender_id === moiId ? tr('Vous') : cite.sender_nom || nomCorrespondant}
              </Text>
              <Text style={[s.citationTexte, { color: p.doux }]} numberOfLines={2}>
                {cite.apercu}
              </Text>
            </TouchableOpacity>
          )}

          {item.supprime && (
            <View style={s.supprime}>
              <Ionicons name="ban-outline" size={14} color={p.doux} />
              <Text style={[s.supprimeTexte, { color: p.doux }]}>{tr('Ce message a été supprimé')}</Text>
            </View>
          )}

          {!!texte && <TexteAvecLiens texte={tr(texte)} style={[s.texte, { color: p.texte }]} couleurLien={p.lien} />}

          {!!audio && (
            <View style={espaceMedia}>
              <AudioPlayerInline url={audio} color={p.vert} textColor={p.texte} />
            </View>
          )}

          {!!image &&
            (video ? (
              <TouchableOpacity style={[s.video, espaceMedia]} onPress={() => onMedia({ url: image, type: 'video' })}>
                <Ionicons name="play-circle" size={60} color="rgba(255,255,255,0.9)" />
                <Text style={s.videoTexte}>{tr('Vidéo')}</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity activeOpacity={0.9} onPress={() => onMedia({ url: image, type: 'image' })}>
                <Image source={{ uri: image }} style={[s.image, espaceMedia]} contentFit="cover" />
              </TouchableOpacity>
            ))}

          <View style={s.pied}>
            <Text style={[s.heure, { color: p.doux }]}>{formatTime(item.date_envoi)}</Text>
            {mine && <Accuse m={item} p={p} />}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const QUEUE = 8;

const s = StyleSheet.create({
  lien: { textDecorationLine: 'underline' },
  jour: { alignItems: 'center', marginVertical: ESPACE.s + 2 },
  jourTexte: { fontSize: TEXTE.normal, fontWeight: '700', paddingHorizontal: ESPACE.m, paddingVertical: 6, borderRadius: RAYON.petit, overflow: 'hidden' },
  ligne: { flexDirection: 'row', marginTop: 2, paddingHorizontal: QUEUE },
  ligneDebut: { marginTop: ESPACE.s },
  ligneMoi: { justifyContent: 'flex-end' },
  ligneAutre: { justifyContent: 'flex-start' },
  glisse: { maxWidth: '84%' },
  glisseMoi: { alignItems: 'flex-end' },
  iconeReponse: { position: 'absolute', left: ESPACE.s, top: '50%', marginTop: -14, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bulle: {
    paddingHorizontal: ESPACE.s + 1,
    paddingTop: 6,
    paddingBottom: 4,
    borderRadius: RAYON.moyen,
    minWidth: 76,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 1,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  coinMoi: { borderTopRightRadius: 0 },
  coinAutre: { borderTopLeftRadius: 0 },
  // Queue : petit triangle collé au coin supérieur de la bulle
  queue: { position: 'absolute', top: 0, width: 0, height: 0, borderTopWidth: 10 },
  queueMoi: { right: -QUEUE, borderRightWidth: QUEUE, borderRightColor: 'transparent' },
  queueAutre: { left: -QUEUE, borderLeftWidth: QUEUE, borderLeftColor: 'transparent' },
  enCours: { opacity: 0.75 },
  citation: { borderLeftWidth: 4, borderRadius: RAYON.petit, paddingHorizontal: ESPACE.s, paddingVertical: 5, marginBottom: 4 },
  citationAuteur: { fontSize: TEXTE.normal, fontWeight: '800' },
  citationTexte: { fontSize: TEXTE.normal },
  supprime: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  supprimeTexte: { fontStyle: 'italic', fontSize: TEXTE.normal },
  texte: { fontSize: 18, lineHeight: 26, paddingRight: 2 },
  apresTexte: { marginTop: ESPACE.xs },
  image: { width: 240, height: 200, borderRadius: RAYON.moyen },
  video: { width: 240, height: 150, borderRadius: RAYON.moyen, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center' },
  videoTexte: { color: '#ffffff', fontSize: TEXTE.normal, marginTop: ESPACE.xs, fontWeight: '700' },
  pied: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 3, marginTop: 1, alignSelf: 'flex-end' },
  heure: { fontSize: TEXTE.petit },
});
