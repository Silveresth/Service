// Médias joints à la demande : photos (5 au plus), une vidéo et une note vocale.
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { useAudioRecorder, useAudioRecorderState, AudioModule, RecordingPresets, setAudioModeAsync } from 'expo-audio';
import { useNotification } from '../../../context/NotificationContext';
import { tr } from '../../../i18n';
import { MAX_PHOTOS } from './constantes';

export default function useMedias() {
  const { showToast } = useNotification();
  const [photos, setPhotos] = useState([]); // assets ImagePicker
  const [video, setVideo] = useState(null);
  const [voix, setVoix] = useState(null); // { uri, duree }
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const etat = useAudioRecorderState(recorder);
  const enregistre = etat.isRecording;
  const secondes = Math.floor((etat.durationMillis || 0) / 1000);

  const ajouterPhotos = (assets) => setPhotos((prev) => [...prev, ...assets].slice(0, MAX_PHOTOS));

  const choisirPhotos = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast(tr('Permission d’accès aux photos requise.'), 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
      if (!res.canceled && res.assets) {
        ajouterPhotos(res.assets);
        showToast(tr('{0} photo(s) ajoutée(s)', [res.assets.length]), 'success');
      }
    } catch {
      showToast(tr('Erreur lors de la sélection des photos.'), 'error');
    }
  };

  const prendrePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showToast(tr('Permission caméra requise.'), 'warning');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ quality: 0.8 });
      if (!res.canceled && res.assets?.[0]) {
        ajouterPhotos([res.assets[0]]);
        showToast(tr('Photo capturée avec succès'), 'success');
      }
    } catch {
      showToast(tr('Erreur lors de la capture photo.'), 'error');
    }
  };

  const retirerPhoto = (idx) => setPhotos((prev) => prev.filter((_, i) => i !== idx));

  const choisirVideo = async (camera) => {
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(camera ? tr('Permission caméra requise.') : tr('Permission d’accès aux vidéos requise.'), 'warning');
        return;
      }
      const opts = { mediaTypes: ['videos'], videoMaxDuration: 30, quality: 0.7 };
      const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets?.[0]) {
        setVideo(res.assets[0]);
        showToast(tr('Vidéo ajoutée'), 'success');
      }
    } catch {
      showToast(tr('Erreur lors de la sélection de la vidéo.'), 'error');
    }
  };

  // Appui : démarre l'enregistrement, ou l'arrête et le garde
  const basculerVoix = async () => {
    try {
      if (enregistre) {
        await recorder.stop();
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        if (recorder.uri && secondes >= 1) {
          setVoix({ uri: recorder.uri, duree: secondes });
          showToast(tr('Note vocale enregistrée ({0}s)', [secondes]), 'success');
        } else {
          showToast(tr('Enregistrement trop court.'), 'warning');
        }
        return;
      }
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Autorisez l\'accès au microphone dans les paramètres de l\'application.'), 'warning');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setVoix(null);
    } catch {
      showToast(tr('Le microphone n\'est pas disponible.'), 'error');
    }
  };

  /** Ajoute les médias au formulaire d'envoi. */
  const joindre = (formData) => {
    photos.forEach((p, i) =>
      formData.append('photos', { uri: p.uri, name: p.fileName || `photo_${i + 1}.jpg`, type: p.mimeType || 'image/jpeg' })
    );
    if (video) formData.append('video', { uri: video.uri, name: video.fileName || 'video.mp4', type: video.mimeType || 'video/mp4' });
    if (voix) formData.append('note_vocale', { uri: voix.uri, name: 'note_vocale.m4a', type: 'audio/m4a' });
  };

  return {
    photos, prendrePhoto, choisirPhotos, retirerPhoto,
    video, choisirVideo, retirerVideo: () => setVideo(null),
    voix, enregistre, secondes, basculerVoix, supprimerVoix: () => setVoix(null),
    joindre,
  };
}
