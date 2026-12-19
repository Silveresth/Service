// Étape 4 de l'assistant : photos, vidéo et note vocale. m = useMedias.
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { Carte, BoutonMedia, commun } from './composants';
import { MAX_PHOTOS } from './constantes';
import { tr } from '../../../i18n';

function Photos({ m }) {
  const { theme } = useTheme();
  return (
    <Carte
      titre={tr('Photos et Justificatifs du problème')}
      sousTitre={tr('Ajoutez des photos de l\'équipement ou de la panne pour aider l\'artisan à préparer le bon matériel.')}
    >
      <View style={commun.rangee}>
        <BoutonMedia icone="camera" texte={tr('Prendre photo')} onPress={m.prendrePhoto} />
        <BoutonMedia icone="images" texte={tr('Galerie photos')} onPress={m.choisirPhotos} />
      </View>
      {m.photos.length > 0 && (
        <View style={s.apercus}>
          <Text style={[commun.libelle, s.apercusTitre, { color: m.photos.length >= MAX_PHOTOS ? ETAT.danger : theme.textSub }]}>
            {m.photos.length}{tr('/5 photos sélectionnées :')}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.vignettes}>
            {m.photos.map((p, idx) => (
              <View key={idx} style={s.vignette}>
                <Image source={{ uri: p.uri }} style={s.plein} />
                <TouchableOpacity style={s.retirer} onPress={() => m.retirerPhoto(idx)}>
                  <Ionicons name="close" size={14} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </Carte>
  );
}

function Video({ m }) {
  const { theme } = useTheme();
  return (
    <Carte titre={tr('Vidéo du problème')} sousTitre={tr('Une vidéo de 30s max pour mieux expliquer le problème.')}>
      {m.video ? (
        <View style={[commun.ligneBordee, s.videoChoisie]}>
          <Ionicons name="film" size={22} color={ETAT.succes} />
          <Text style={[commun.ligneBordeeTexte, { color: theme.textMain }]} numberOfLines={1}>
            {m.video.fileName || tr('Vidéo sélectionnée')}
            {m.video.duration ? tr('({0}s)', [Math.round(m.video.duration / 1000)]) : ''}
          </Text>
          <TouchableOpacity onPress={m.retirerVideo}>
            <Ionicons name="close-circle" size={22} color={ETAT.danger} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={commun.rangee}>
          <BoutonMedia icone="videocam" couleur={ETAT.info} texte={tr('Filmer')} onPress={() => m.choisirVideo(true)} />
          <BoutonMedia icone="film" couleur={ETAT.info} texte={tr('Galerie vidéos')} onPress={() => m.choisirVideo(false)} />
        </View>
      )}
    </Carte>
  );
}

function NoteVocale({ m }) {
  const { theme } = useTheme();
  let libelle = tr('Enregistrer une note vocale');
  if (m.enregistre) libelle = tr('Enregistrement... {0}s (Appuyer pour arrêter)', [m.secondes]);
  else if (m.voix) libelle = tr('Note vocale enregistrée ({0}s) - Réenregistrer', [m.voix.duree]);
  return (
    <Carte titre={tr('Note vocale explicative')} sousTitre={tr('Vous pouvez expliquer le problème à voix haute en quelques secondes.')}>
      <TouchableOpacity
        style={[commun.ligneBordee, m.enregistre ? s.enregistre : { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={m.basculerVoix}
        activeOpacity={0.8}
      >
        <Ionicons name={m.enregistre ? 'stop-circle' : 'mic'} size={24} color={m.enregistre ? ETAT.danger : theme.primary} />
        <Text style={[commun.ligneBordeeTexte, m.enregistre ? s.rouge : { color: theme.textMain }]}>{libelle}</Text>
      </TouchableOpacity>
      {!!m.voix && !m.enregistre && (
        <TouchableOpacity style={s.supprimer} onPress={m.supprimerVoix}>
          <Ionicons name="trash-outline" size={14} color={ETAT.danger} />
          <Text style={s.supprimerTexte}>{tr('Supprimer la note')}</Text>
        </TouchableOpacity>
      )}
    </Carte>
  );
}

export default function EtapeMedias({ m }) {
  return (
    <View style={commun.pile}>
      <Photos m={m} />
      <Video m={m} />
      <NoteVocale m={m} />
    </View>
  );
}

const s = StyleSheet.create({
  apercus: { marginTop: ESPACE.l },
  apercusTitre: { marginBottom: ESPACE.s },
  vignettes: { gap: ESPACE.s + 2 },
  vignette: { width: 72, height: 72, borderRadius: RAYON.moyen, overflow: 'hidden' },
  plein: { width: '100%', height: '100%' },
  retirer: {
    position: 'absolute',
    top: ESPACE.xs,
    right: ESPACE.xs,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoChoisie: { backgroundColor: teinte(ETAT.succes, 0.08), borderColor: teinte(ETAT.succes, 0.3) },
  enregistre: { backgroundColor: teinte(ETAT.danger, 0.15), borderColor: ETAT.danger },
  rouge: { color: ETAT.danger },
  supprimer: { alignSelf: 'flex-end', marginTop: ESPACE.s, flexDirection: 'row', alignItems: 'center', gap: ESPACE.xs },
  supprimerTexte: { color: ETAT.danger, fontSize: TEXTE.secondaire, fontWeight: '700' },
});
