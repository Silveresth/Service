// Enregistrement d'une note vocale (expo-audio).
import { useState } from 'react';
import { useAudioRecorder, useAudioRecorderState, AudioModule, RecordingPresets, setAudioModeAsync } from 'expo-audio';
import { tr } from '../../../i18n';
import { nomFichier } from './outils';

/** onErreur(message) ; onEnregistree(media) reçoit { uri, field, name, type } prêt à envoyer. */
export default function useNoteVocale({ onErreur, onEnregistree }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const etat = useAudioRecorderState(recorder);
  const [enregistre, setEnregistre] = useState(false);
  const secondes = Math.floor((etat.durationMillis || 0) / 1000);

  const demarrer = async () => {
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        onErreur(tr('Permission microphone refusée. Autorisez l\'accès dans les paramètres.'));
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setEnregistre(true);
      onErreur('');
    } catch (e) {
      onErreur(tr('Erreur microphone : {0}', [e?.message || e]));
    }
  };

  /** envoyer = false : l'enregistrement est jeté. */
  const arreter = async (envoyer) => {
    try {
      await recorder.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    } catch {
      // déjà arrêté
    }
    setEnregistre(false);
    const uri = recorder.uri;
    if (!envoyer) return;
    if (!uri || secondes < 1) {
      onErreur(tr('Enregistrement trop court ou vide.'));
      return;
    }
    onEnregistree({ uri, field: 'audio', name: nomFichier('note_vocale', 'm4a'), type: 'audio/m4a' });
  };

  return { enregistre, secondes, demarrer, arreter };
}
