/* Enregistrer une note vocale pour décrire son problème (au lieu d'écrire). */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  useAudioRecorder,
  useAudioRecorderState,
  useAudioPlayer,
  useAudioPlayerStatus,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { tr } from '../i18n';

const DUREE_MAX = 120; // secondes

/** Fichier prêt à joindre à un FormData. */
export const fichierAudio = (uri) => ({ uri, name: 'note_vocale.m4a', type: 'audio/m4a' });

export default function NoteVocale({ uri, onChange }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const etat = useAudioRecorderState(recorder);
  const lecteur = useAudioPlayer(uri || null);
  const lecture = useAudioPlayerStatus(lecteur);
  const [duree, setDuree] = useState(0);
  const secondes = Math.floor((etat.durationMillis || 0) / 1000);

  const arreter = () =>
    recorder
      .stop()
      .then(() => setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }))
      .then(() => {
        if (recorder.uri && secondes >= 1) {
          setDuree(secondes);
          onChange(recorder.uri);
        } else {
          showToast(tr('Note trop courte : maintenez l’enregistrement au moins 1 seconde.'), 'warning');
        }
      });

  // Arrêt automatique à la durée maximale
  useEffect(() => {
    if (etat.isRecording && secondes >= DUREE_MAX) arreter();
  }, [secondes, etat.isRecording]); // eslint-disable-line react-hooks/exhaustive-deps -- vérifié à chaque seconde d'enregistrement

  const basculer = async () => {
    try {
      if (etat.isRecording) {
        await arreter();
        return;
      }
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Autorisez l\'accès au microphone dans les paramètres.'), 'warning');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      showToast(tr('Impossible d\'enregistrer la note vocale.'), 'error');
    }
  };

  const ecouter = () => {
    if (lecture.playing) {
      lecteur.pause();
      return;
    }
    lecteur.seekTo(0);
    lecteur.play();
  };

  if (uri && !etat.isRecording) {
    return (
      <View style={[s.boite, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <TouchableOpacity onPress={ecouter} style={[s.rond, { backgroundColor: theme.primary }]} accessibilityLabel={tr('Écouter la note vocale')}>
          <Ionicons name={lecture.playing ? 'pause' : 'play'} size={30} color="#fff" />
        </TouchableOpacity>
        <Text style={[s.flex, s.gras, { color: theme.textMain }]}>{tr('Note vocale ·')} {duree || 1} {tr('s')}</Text>
        <TouchableOpacity onPress={() => onChange(null)} accessibilityLabel={tr('Supprimer la note vocale')} hitSlop={10}>
          <Ionicons name="trash-outline" size={28} color="#ef4444" />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <TouchableOpacity
      onPress={basculer}
      style={[s.boite, etat.isRecording ? s.boiteEnregistre : { backgroundColor: theme.surface, borderColor: theme.border }]}
      accessibilityRole="button"
    >
      <View style={[s.rond, etat.isRecording ? s.rondEnregistre : { backgroundColor: theme.primary }]}>
        <Ionicons name={etat.isRecording ? 'stop' : 'mic'} size={30} color="#fff" />
      </View>
      <View style={s.flex}>
        <Text style={[s.titre, { color: theme.textMain }]}>
          {etat.isRecording ? tr('Enregistrement… {0} s (touchez pour arrêter)', [secondes]) : tr('Expliquer par la voix')}
        </Text>
        {!etat.isRecording && (
          <Text style={[s.petit, { color: theme.textSub }]}>{tr('Parlez dans votre langue, l’artisan écoutera.')}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  gras: { fontWeight: '700' },
  titre: { fontWeight: '800' },
  petit: { fontSize: 16 },
  boiteEnregistre: { backgroundColor: 'rgba(239,68,68,0.1)', borderColor: '#ef4444' },
  rondEnregistre: { backgroundColor: '#ef4444' },
  boite: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 2, borderRadius: 18, padding: 14 },
  rond: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
});
