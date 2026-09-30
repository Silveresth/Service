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
  }, [secondes, etat.isRecording]);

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
    } catch (e) {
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
          <Ionicons name={lecture.playing ? 'pause' : 'play'} size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={{ flex: 1, color: theme.textMain, fontWeight: '700' }}>{tr('Note vocale ·')} {duree || 1} {tr('s')}</Text>
        <TouchableOpacity onPress={() => onChange(null)} accessibilityLabel={tr('Supprimer la note vocale')} hitSlop={10}>
          <Ionicons name="trash-outline" size={20} color="#ef4444" />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <TouchableOpacity
      onPress={basculer}
      style={[s.boite, { backgroundColor: etat.isRecording ? 'rgba(239,68,68,0.1)' : theme.surface, borderColor: etat.isRecording ? '#ef4444' : theme.border }]}
      accessibilityRole="button"
    >
      <View style={[s.rond, { backgroundColor: etat.isRecording ? '#ef4444' : theme.primary }]}>
        <Ionicons name={etat.isRecording ? 'stop' : 'mic'} size={20} color="#fff" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.textMain, fontWeight: '800' }}>
          {etat.isRecording ? tr('Enregistrement… {0} s (touchez pour arrêter)', [secondes]) : tr('Expliquer par la voix')}
        </Text>
        {!etat.isRecording && (
          <Text style={{ color: theme.textSub, fontSize: 12 }}>{tr('Parlez dans votre langue, l’artisan écoutera.')}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  boite: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, padding: 12 },
  rond: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
