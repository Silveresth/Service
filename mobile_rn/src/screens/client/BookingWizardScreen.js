import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { getCurrentPosition, reverseGeocode } from '../../utils/geo';
import {
  useAudioRecorder,
  useAudioRecorderState,
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
} from 'expo-audio';
import Header from '../../components/Header';
import InteractiveMap from '../../components/InteractiveMap';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';


const PROBLEMS_BY_CATEGORY = {
  plomberie: ['Fuite d\'eau', 'Robinet cassé', 'WC bouché', 'Chauffe-eau HS', 'Canalisation bouchée', 'Tuyau éclaté', 'Pression d\'eau faible'],
  electricite: ['Prise morte', 'Coupure partielle', 'Disjoncteur sauté', 'Court-circuit', 'Éclairage défaillant', 'Tableau électrique HS', 'Câblage à refaire'],
  carrelage: ['Carrelage cassé', 'Pose de carrelage sol', 'Pose faïence murale', 'Rénovation salle de bain', 'Jointoiement', 'Carrelage extérieur'],
  peinture: ['Peinture intérieure', 'Peinture extérieure', 'Fissures à reboucher', 'Enduit de lissage', 'Décoration murale', 'Refaire un plafond'],
  menuiserie: ['Porte qui coince', 'Serrure à changer', 'Placard à installer', 'Fenêtre à réparer', 'Parquet abîmé', 'Pose de cuisine'],
  climatisation: ['Clim ne refroidit plus', 'Fuite gaz frigorigène', 'Nettoyage filtre', 'Installation climatiseur', 'Bruit anormal'],
  default: ['Dépannage d\'urgence', 'Installation neuve', 'Remplacement de pièce', 'Diagnostic & Devis', 'Travaux de rénovation', 'Entretien régulier'],
};

function getProblemsForCategory(catName) {
  if (!catName) return PROBLEMS_BY_CATEGORY.default;
  const name = catName.toLowerCase();
  for (const [k, v] of Object.entries(PROBLEMS_BY_CATEGORY)) {
    if (name.includes(k)) return v;
  }
  return PROBLEMS_BY_CATEGORY.default;
}

export default function BookingWizardScreen({ navigation, route }) {
  const { serviceId, service: initialService } = route.params || {};
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast, showAlert } = useNotification();

  const [step, setStep] = useState(1); // 1: Planning, 2: Problème, 3: Localisation, 4: Médias, 5: Paiement
  const [service, setService] = useState(initialService || null);
  const [loadingService, setLoadingService] = useState(!initialService && !!serviceId);

  // Step 1 - Planification ('planifiee' = valeur attendue par le backend)
  const [typeDemande, setTypeDemande] = useState('urgente'); // 'urgente' | 'planifiee'
  const [dateIntervention, setDateIntervention] = useState(new Date().toISOString().split('T')[0]);
  const [heureIntervention, setHeureIntervention] = useState('09:00');

  // Step 2 - Détails du problème
  const [selectedProblems, setSelectedProblems] = useState([]);
  const [description, setDescription] = useState('');

  // Step 3 - Localisation
  const [lieu, setLieu] = useState('');
  const [precisionsLieu, setPrecisionsLieu] = useState('');
  const [seDeplacer, setSeDeplacer] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [coords, setCoords] = useState({ lat: 6.1256, lng: 1.2254 }); // centre de carte initial
  const [coordsChoisies, setCoordsChoisies] = useState(false); // vraie position choisie par le client ?

  // Step 4 - Médias (Photos, vidéo & note vocale réellement envoyées)
  const [photos, setPhotos] = useState([]); // assets ImagePicker (max 5)
  const [video, setVideo] = useState(null); // asset ImagePicker
  const [voiceUri, setVoiceUri] = useState(null);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const isRecording = recorderState.isRecording;

  // Step 5 - Paiement & Confirmation
  const [moyenPaiement, setMoyenPaiement] = useState('TMoney'); // 'TMoney' | 'Flooz' | 'Cash'
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!service && serviceId) {
      api.get(`/services/${serviceId}/`)
        .then((res) => setService(res.data))
        .catch((err) => console.warn('[Booking] Svc error:', err))
        .finally(() => setLoadingService(false));
    }
  }, [service, serviceId]);

  const problemOptions = getProblemsForCategory(service?.categorie?.nom || service?.nom || service?.titre);


  const toggleProblem = (p) => {
    setSelectedProblems((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  // Adresse lisible à partir des coordonnées (OpenStreetMap), comme la version Capacitor
  const handleMapSelect = async ({ lat, lng }) => {
    setCoords({ lat, lng });
    setCoordsChoisies(true);
    const lieuTrouve = await reverseGeocode(lat, lng);
    setLieu(lieuTrouve?.adresse || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  };

  const handleFetchCurrentGps = async () => {
    setGpsLoading(true);
    try {
      const pos = await getCurrentPosition();
      if (!pos) {
        showToast('Localisation indisponible. Déplacez le marqueur sur la carte.', 'warning');
        return;
      }
      await handleMapSelect(pos);
      showToast('Position GPS détectée avec succès !', 'success');
    } finally {
      setGpsLoading(false);
    }
  };

  const handlePickPhoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast('Permission d’accès aux photos requise.', 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (!res.canceled && res.assets) {
        setPhotos((prev) => [...prev, ...res.assets].slice(0, 5));
        showToast(`${res.assets.length} photo(s) ajoutée(s)`, 'success');
      }
    } catch (e) {
      showToast('Erreur lors de la sélection des photos.', 'error');
    }
  };

  const handleTakePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        showToast('Permission caméra requise.', 'warning');
        return;
      }
      const res = await ImagePicker.launchCameraAsync({
        quality: 0.8,
      });

      if (!res.canceled && res.assets && res.assets[0]) {
        setPhotos((prev) => [...prev, res.assets[0]].slice(0, 5));
        showToast('Photo capturée avec succès', 'success');
      }
    } catch (e) {
      showToast('Erreur lors de la capture photo.', 'error');
    }
  };

  const handleRemovePhoto = (idx) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePickVideo = async (fromCamera) => {
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(fromCamera ? 'Permission caméra requise.' : 'Permission d’accès aux vidéos requise.', 'warning');
        return;
      }
      const opts = { mediaTypes: ['videos'], videoMaxDuration: 30, quality: 0.7 };
      const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets?.[0]) {
        setVideo(res.assets[0]);
        showToast('Vidéo ajoutée', 'success');
      }
    } catch (e) {
      showToast('Erreur lors de la sélection de la vidéo.', 'error');
    }
  };

  // Note vocale réelle (expo-audio)
  const handleToggleVoice = async () => {
    try {
      if (isRecording) {
        await recorder.stop();
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        const secs = Math.floor((recorderState.durationMillis || 0) / 1000);
        if (recorder.uri && secs >= 1) {
          setVoiceUri(recorder.uri);
          setVoiceDuration(secs);
          showToast(`Note vocale enregistrée (${secs}s)`, 'success');
        } else {
          showToast('Enregistrement trop court.', 'warning');
        }
        return;
      }
      const perm = await AudioModule.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        showToast("Autorisez l'accès au microphone dans les paramètres de l'application.", 'warning');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setVoiceUri(null);
      setVoiceDuration(0);
    } catch (e) {
      showToast("Le microphone n'est pas disponible.", 'error');
    }
  };

  const handleNext = () => {
    setErrorMsg('');
    if (step === 1 && typeDemande === 'planifiee' && (!dateIntervention || !heureIntervention)) {
      setErrorMsg("Spécifiez la date et l'heure.");
      return;
    }
    if (step === 1 && typeDemande === 'planifiee' && Number.isNaN(new Date(`${dateIntervention}T${heureIntervention}:00`).getTime())) {
      setErrorMsg('Date ou heure invalide (format AAAA-MM-JJ et HH:MM).');
      return;
    }
    if (step === 2 && !description.trim() && selectedProblems.length === 0) {
      setErrorMsg('Veuillez sélectionner ou décrire le problème rencontré.');
      return;
    }
    if (step === 3 && !seDeplacer && !lieu.trim()) {
      setErrorMsg("Veuillez indiquer l'adresse d'intervention.");
      return;
    }
    if (step === 4 && isRecording) {
      setErrorMsg("Arrêtez d'abord l'enregistrement vocal.");
      return;
    }
    if (step < 5) {
      setStep(step + 1);
    } else {
      handleSubmitBooking();
    }
  };

  const handleSubmitBooking = async () => {
    if (!user) {
      showToast('Veuillez vous connecter pour confirmer la réservation', 'info');
      navigation.navigate('Login');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    const targetServiceId = service?.id || serviceId;
    if (!targetServiceId) {
      setErrorMsg('Service introuvable. Revenez à la fiche du service.');
      setSubmitting(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append('service_id', String(targetServiceId));
      formData.append('type_demande', typeDemande);
      formData.append(
        'date_debut',
        typeDemande === 'planifiee'
          ? new Date(`${dateIntervention}T${heureIntervention}:00`).toISOString()
          : new Date().toISOString()
      );
      const lieuFinal = seDeplacer ? 'Déplacement chez le prestataire' : lieu;
      formData.append('lieu', precisionsLieu.trim() ? `${lieuFinal} (${precisionsLieu.trim()})` : lieuFinal);
      formData.append('client_se_deplace', seDeplacer ? 'true' : 'false');
      formData.append('notes', `${selectedProblems.join(', ')}${description.trim() ? `\n${description.trim()}` : ''}`);
      // Coordonnées envoyées uniquement si le client a réellement indiqué sa position
      if (!seDeplacer && coordsChoisies) {
        formData.append('latitude', String(coords.lat.toFixed(6)));
        formData.append('longitude', String(coords.lng.toFixed(6)));
      }
      formData.append('moyen_paiement', moyenPaiement);
      photos.forEach((p, i) =>
        formData.append('photos', { uri: p.uri, name: p.fileName || `photo_${i + 1}.jpg`, type: p.mimeType || 'image/jpeg' })
      );
      if (video) {
        formData.append('video', { uri: video.uri, name: video.fileName || 'video.mp4', type: video.mimeType || 'video/mp4' });
      }
      if (voiceUri) {
        formData.append('note_vocale', { uri: voiceUri, name: 'note_vocale.m4a', type: 'audio/m4a' });
      }

      await api.post('/reservations/reserver/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });

      await showAlert(
        'Votre demande a été enregistrée. Le prestataire va la consulter et vous confirmer dans les plus brefs délais.',
        'Demande envoyée ! 🎉'
      );
      navigation.navigate('Reservations');
    } catch (err) {
      console.warn('[Booking] Submit error:', err?.message);
      const msg =
        err.response?.data?.error ||
        err.response?.data?.detail ||
        err.response?.data?.non_field_errors?.[0] ||
        "Erreur lors de l'envoi. Vérifiez votre connexion.";
      const low = String(msg).toLowerCase();
      const isLimit = ['limit', 'quota', 'abonne', 'pack'].some((k) => low.includes(k));
      if ((err.response?.status === 403 || err.response?.status === 400) && isLimit) {
        await showAlert(`${msg}\n\nPassez au Pack Drive Client pour des réservations illimitées.`, 'Limite atteinte 🔒');
        navigation.navigate('AbonnementClient');
        return;
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingService) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textMuted, marginTop: 12 }}>Chargement du service…</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header title="Réserver une prestation" showBack={true} navigation={navigation} />

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 100 }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Step Indicator Bar */}
        <View style={styles.stepHeader}>
          <View>
            <Text style={[styles.stepTitle, { color: theme.textMain }]}>
              {step === 1 && '1. Type & Date d’intervention'}
              {step === 2 && '2. Détails du problème'}
              {step === 3 && '3. Localisation & Adresse'}
              {step === 4 && '4. Photos & Médias du problème'}
              {step === 5 && '5. Mode de paiement & Validation'}
            </Text>
            <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2 }}>
              {service?.nom || service?.titre || 'Service sélectionné'}
            </Text>
          </View>

          <View style={[styles.stepPill, { backgroundColor: theme.surface }]}>
            <Text style={[styles.stepBadge, { color: theme.primary }]}>Étape {step} / 5</Text>
          </View>
        </View>

        {/* Step Progress Dots */}
        <View style={styles.progressBarRow}>
          {[1, 2, 3, 4, 5].map((s) => (
            <View
              key={s}
              style={[
                styles.progressDot,
                {
                  backgroundColor: s <= step ? theme.primary : theme.border,
                  flex: 1,
                },
              ]}
            />
          ))}
        </View>

        {/* Error Alert */}
        {!!errorMsg && (
          <View style={[styles.errorBox, { backgroundColor: 'rgba(239, 68, 68, 0.12)' }]}>
            <Ionicons name="alert-circle" size={18} color="#ef4444" />
            <Text style={{ color: '#ef4444', fontSize: 13, fontWeight: '600', flex: 1 }}>
              {errorMsg}
            </Text>
          </View>
        )}

        {/* ============================================================ */}
        {/* STEP 1: TYPE DE DEMANDE & PLANNING */}
        {/* ============================================================ */}
        {step === 1 && (
          <View style={{ gap: 14 }}>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Type d'intervention</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <TouchableOpacity
                  style={[
                    styles.typeChoiceBtn,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    typeDemande === 'urgente' && {
                      borderColor: theme.primary,
                      backgroundColor: 'rgba(2, 132, 199, 0.08)',
                    },
                  ]}
                  onPress={() => setTypeDemande('urgente')}
                >
                  <Ionicons
                    name="flash"
                    size={22}
                    color={typeDemande === 'urgente' ? theme.primary : theme.textSub}
                  />
                  <Text
                    style={[
                      styles.typeChoiceTitle,
                      { color: typeDemande === 'urgente' ? theme.primary : theme.textMain },
                    ]}
                  >
                    Dépannage Urgent
                  </Text>
                  <Text style={[styles.typeChoiceSub, { color: theme.textSub }]}>
                    Artisan disponible immédiatement
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.typeChoiceBtn,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    typeDemande === 'planifiee' && {
                      borderColor: theme.primary,
                      backgroundColor: 'rgba(2, 132, 199, 0.08)',
                    },
                  ]}
                  onPress={() => setTypeDemande('planifiee')}
                >
                  <Ionicons
                    name="calendar"
                    size={22}
                    color={typeDemande === 'planifiee' ? theme.primary : theme.textSub}
                  />
                  <Text
                    style={[
                      styles.typeChoiceTitle,
                      { color: typeDemande === 'planifiee' ? theme.primary : theme.textMain },
                    ]}
                  >
                    Sur Rendez-vous
                  </Text>
                  <Text style={[styles.typeChoiceSub, { color: theme.textSub }]}>
                    Planifiez la date & l'heure
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Date & Heure (uniquement pour une demande planifiée) */}
            {typeDemande === 'planifiee' && (
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Date et Heure souhaitées</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                <View style={{ flex: 1.5 }}>
                  <Text style={[styles.inputLabel, { color: theme.textSub }]}>Date (AAAA-MM-JJ)</Text>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                    ]}
                    value={dateIntervention}
                    onChangeText={setDateIntervention}
                    placeholder="2026-09-25"
                    placeholderTextColor={theme.textSub}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.inputLabel, { color: theme.textSub }]}>Heure</Text>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                    ]}
                    value={heureIntervention}
                    onChangeText={setHeureIntervention}
                    placeholder="09:00"
                    placeholderTextColor={theme.textSub}
                  />
                </View>
              </View>
            </View>
            )}
          </View>
        )}

        {/* ============================================================ */}
        {/* STEP 2: DÉTAILS DU PROBLÈME */}
        {/* ============================================================ */}
        {step === 2 && (
          <View style={{ gap: 14 }}>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>
                Sélectionnez le(s) problème(s) rencontré(s) :
              </Text>
              <View style={styles.problemsGrid}>
                {problemOptions.map((prob) => {
                  const isSelected = selectedProblems.includes(prob);
                  return (
                    <TouchableOpacity
                      key={prob}
                      style={[
                        styles.problemChip,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        isSelected && { borderColor: theme.primary, backgroundColor: 'rgba(2, 132, 199, 0.1)' },
                      ]}
                      onPress={() => toggleProblem(prob)}
                    >
                      <Ionicons
                        name={isSelected ? 'checkbox' : 'square-outline'}
                        size={16}
                        color={isSelected ? theme.primary : theme.textSub}
                      />
                      <Text
                        style={[
                          styles.problemChipText,
                          { color: isSelected ? theme.primary : theme.textMain, fontWeight: isSelected ? '800' : '600' },
                        ]}
                      >
                        {prob}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Description détaillée</Text>
              <TextInput
                style={[
                  styles.textArea,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Décrivez précisément ce qui ne va pas (symptômes, pièces, marque)..."
                placeholderTextColor={theme.textSub}
                multiline
                numberOfLines={4}
                value={description}
                onChangeText={setDescription}
              />
            </View>
          </View>
        )}

        {/* ============================================================ */}
        {/* STEP 3: LOCALISATION GPS */}
        {/* ============================================================ */}
        {step === 3 && (
          <View style={{ gap: 14 }}>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Lieu de la prestation</Text>

              {!seDeplacer ? (
                <>
                  {/* Bouton GPS Direct */}
                  <TouchableOpacity
                    style={[styles.gpsAutoBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={handleFetchCurrentGps}
                    disabled={gpsLoading}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="navigate" size={18} color={theme.primary} />
                    <Text style={[styles.gpsAutoText, { color: theme.primary }]}>
                      {gpsLoading ? 'Localisation en cours...' : 'Utiliser ma position GPS actuelle'}
                    </Text>
                  </TouchableOpacity>

                  {/* Carte : touchez ou déplacez le marqueur pour choisir le lieu exact */}
                  <InteractiveMap
                    center={coords}
                    zoom={15}
                    selectable
                    onLocationSelect={handleMapSelect}
                    height={200}
                    style={{ marginTop: 12 }}
                  />
                  <Text style={{ color: theme.textSub, fontSize: 11, textAlign: 'center', marginTop: 6 }}>
                    Touchez la carte ou déplacez le marqueur pour préciser le lieu d'intervention
                  </Text>

                  <Text style={[styles.inputLabel, { color: theme.textSub, marginTop: 14 }]}>
                    Adresse / Quartier *
                  </Text>
                  <TextInput
                    style={[
                      styles.inputBox,
                      { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                    ]}
                    placeholder="Ex: Tokoin Ramco, en face de la pharmacie"
                    placeholderTextColor={theme.textSub}
                    value={lieu}
                    onChangeText={setLieu}
                  />
                </>
              ) : (
                <View style={[styles.errorBox, { backgroundColor: 'rgba(16,185,129,0.1)', marginTop: 12, marginBottom: 0 }]}>
                  <Ionicons name="information-circle" size={18} color="#10b981" />
                  <Text style={{ color: '#10b981', fontSize: 12, fontWeight: '600', flex: 1 }}>
                    Le prestataire vous communiquera son adresse après confirmation.
                  </Text>
                </View>
              )}

              <Text style={[styles.inputLabel, { color: theme.textSub, marginTop: 12 }]}>
                Précisions de repérage (Porte, étage, point de repère)
              </Text>
              <TextInput
                style={[
                  styles.inputBox,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Ex: Maison blanche à portail noir"
                placeholderTextColor={theme.textSub}
                value={precisionsLieu}
                onChangeText={setPrecisionsLieu}
              />

              {/* Déplacement client toggle */}
              <TouchableOpacity
                style={[styles.checkboxRow, { borderTopColor: theme.border }]}
                onPress={() => setSeDeplacer(!seDeplacer)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={seDeplacer ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={seDeplacer ? theme.primary : theme.textSub}
                />
                <Text style={{ color: theme.textMain, fontSize: 13, flex: 1 }}>
                  Je me déplace directement à l'atelier de l'artisan
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ============================================================ */}
        {/* STEP 4: MÉDIAS & PHOTOS DE LA PANNE (NOUVEAU & COMPLET) */}
        {/* ============================================================ */}
        {step === 4 && (
          <View style={{ gap: 14 }}>
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>
                Photos et Justificatifs du problème
              </Text>
              <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2, marginBottom: 14 }}>
                Ajoutez des photos de l'équipement ou de la panne pour aider l'artisan à préparer le bon matériel.
              </Text>

              {/* Action Buttons for Media */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  style={[styles.mediaActionBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                  onPress={handleTakePhoto}
                  activeOpacity={0.8}
                >
                  <Ionicons name="camera" size={20} color={theme.primary} />
                  <Text style={[styles.mediaActionText, { color: theme.textMain }]}>Prendre photo</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.mediaActionBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                  onPress={handlePickPhoto}
                  activeOpacity={0.8}
                >
                  <Ionicons name="images" size={20} color={theme.primary} />
                  <Text style={[styles.mediaActionText, { color: theme.textMain }]}>Galerie photos</Text>
                </TouchableOpacity>
              </View>

              {/* Preview Attached Photos */}
              {photos.length > 0 && (
                <View style={{ marginTop: 16 }}>
                  <Text style={[styles.inputLabel, { color: photos.length >= 5 ? '#ef4444' : theme.textSub, marginBottom: 8 }]}>
                    {photos.length}/5 photos sélectionnées :
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                    {photos.map((p, idx) => (
                      <View key={idx} style={styles.photoThumbWrapper}>
                        <Image source={{ uri: p.uri }} style={styles.photoThumb} />
                        <TouchableOpacity
                          style={styles.removePhotoBtn}
                          onPress={() => handleRemovePhoto(idx)}
                        >
                          <Ionicons name="close" size={14} color="#ffffff" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Vidéo */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Vidéo du problème</Text>
              <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2, marginBottom: 12 }}>
                Une vidéo de 30s max pour mieux expliquer le problème.
              </Text>
              {video ? (
                <View style={[styles.voiceRecordBtn, { backgroundColor: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.3)' }]}>
                  <Ionicons name="film" size={22} color="#10b981" />
                  <Text style={[styles.voiceRecordText, { color: theme.textMain }]} numberOfLines={1}>
                    {video.fileName || 'Vidéo sélectionnée'}
                    {video.duration ? ` (${Math.round(video.duration / 1000)}s)` : ''}
                  </Text>
                  <TouchableOpacity onPress={() => setVideo(null)}>
                    <Ionicons name="close-circle" size={22} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <TouchableOpacity
                    style={[styles.mediaActionBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={() => handlePickVideo(true)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="videocam" size={20} color="#3b82f6" />
                    <Text style={[styles.mediaActionText, { color: theme.textMain }]}>Filmer</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.mediaActionBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
                    onPress={() => handlePickVideo(false)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="film" size={20} color="#3b82f6" />
                    <Text style={[styles.mediaActionText, { color: theme.textMain }]}>Galerie vidéos</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Note Vocale Option */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Note vocale explicative</Text>
              <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2, marginBottom: 12 }}>
                Vous pouvez expliquer le problème à voix haute en quelques secondes.
              </Text>

              <TouchableOpacity
                style={[
                  styles.voiceRecordBtn,
                  {
                    backgroundColor: isRecording ? 'rgba(239, 68, 68, 0.15)' : theme.surface,
                    borderColor: isRecording ? '#ef4444' : theme.border,
                  },
                ]}
                onPress={handleToggleVoice}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={isRecording ? 'stop-circle' : 'mic'}
                  size={24}
                  color={isRecording ? '#ef4444' : theme.primary}
                />
                <Text
                  style={[
                    styles.voiceRecordText,
                    { color: isRecording ? '#ef4444' : theme.textMain },
                  ]}
                >
                  {isRecording
                    ? `Enregistrement... ${Math.floor((recorderState.durationMillis || 0) / 1000)}s (Appuyer pour arrêter)`
                    : voiceUri
                    ? `Note vocale enregistrée (${voiceDuration}s) - Réenregistrer`
                    : 'Enregistrer une note vocale'}
                </Text>
              </TouchableOpacity>
              {!!voiceUri && !isRecording && (
                <TouchableOpacity
                  style={{ alignSelf: 'flex-end', marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  onPress={() => {
                    setVoiceUri(null);
                    setVoiceDuration(0);
                  }}
                >
                  <Ionicons name="trash-outline" size={14} color="#ef4444" />
                  <Text style={{ color: '#ef4444', fontSize: 12, fontWeight: '700' }}>Supprimer la note</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* ============================================================ */}
        {/* STEP 5: PAIEMENT & CONFIRMATION SÉCURISÉE */}
        {/* ============================================================ */}
        {step === 5 && (
          <View style={{ gap: 14 }}>
            {/* Summary Box */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Récapitulatif de votre demande</Text>

              <View style={[styles.summaryRow, { borderBottomColor: theme.border }]}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Prestation</Text>
                <Text style={[styles.summaryVal, { color: theme.textMain }]}>
                  {service?.nom || service?.titre || 'Dépannage'}
                </Text>
              </View>


              <View style={[styles.summaryRow, { borderBottomColor: theme.border }]}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Type</Text>
                <Text style={[styles.summaryVal, { color: theme.textMain }]}>
                  {typeDemande === 'urgente' ? '⚡ Urgente' : `📅 Planifiée — ${dateIntervention} à ${heureIntervention}`}
                </Text>
              </View>

              <View style={[styles.summaryRow, { borderBottomColor: theme.border }]}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Problèmes</Text>
                <Text style={[styles.summaryVal, { color: theme.textMain }]} numberOfLines={2}>
                  {selectedProblems.length > 0 ? selectedProblems.join(', ') : 'Description libre'}
                </Text>
              </View>

              <View style={[styles.summaryRow, { borderBottomColor: theme.border }]}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Lieu</Text>
                <Text style={[styles.summaryVal, { color: theme.textMain }]} numberOfLines={2}>
                  {seDeplacer ? 'Déplacement chez le prestataire' : lieu}
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Fichiers joints</Text>
                <Text style={[styles.summaryVal, { color: theme.primary }]}>
                  {photos.length} photo(s){video ? ', 1 vidéo' : ''}{voiceUri ? ', note vocale' : ''}
                </Text>
              </View>
            </View>

            {/* Mode de Paiement */}
            <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Text style={[styles.cardTitle, { color: theme.textMain }]}>Moyen de paiement</Text>
              <Text style={{ color: theme.textSub, fontSize: 12, marginTop: 2, marginBottom: 12 }}>
                Paiement sécurisé par compte séquestre Service Market Togo
              </Text>

              <View style={{ gap: 10 }}>
                {[
                  { id: 'TMoney', label: 'T-Money (Mixte / Mobile)', icon: 'phone-portrait' },
                  { id: 'Flooz', label: 'Moov Flooz', icon: 'phone-portrait' },
                  { id: 'Cash', label: 'Espèces (paiement en main propre)', icon: 'cash' },
                ].map((m) => {
                  const isSelected = moyenPaiement === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      style={[
                        styles.paymentOption,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        isSelected && { borderColor: theme.primary, backgroundColor: 'rgba(2, 132, 199, 0.08)' },
                      ]}
                      onPress={() => setMoyenPaiement(m.id)}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                        size={18}
                        color={isSelected ? theme.primary : theme.textSub}
                      />
                      <Text
                        style={[
                          styles.paymentOptionText,
                          { color: theme.textMain, fontWeight: isSelected ? '800' : '600' },
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Wizard Navigation Buttons */}
        <View style={styles.wizardFooter}>
          {step > 1 && (
            <TouchableOpacity
              style={[styles.prevBtn, { borderColor: theme.border }]}
              onPress={() => setStep(step - 1)}
              activeOpacity={0.8}
            >
              <Ionicons name="arrow-back" size={18} color={theme.textMain} />
              <Text style={[styles.prevBtnText, { color: theme.textMain }]}>Retour</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.nextBtn, { backgroundColor: theme.primary }]}
            onPress={handleNext}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <>
                <Text style={styles.nextBtnText}>
                  {step === 5 ? 'Confirmer la réservation' : 'Continuer'}
                </Text>
                {step < 5 && <Ionicons name="arrow-forward" size={18} color="#ffffff" />}
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  stepPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  stepBadge: {
    fontSize: 12,
    fontWeight: '800',
  },
  progressBarRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 16,
  },
  progressDot: {
    height: 4,
    borderRadius: 2,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 8,
    marginBottom: 14,
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  typeChoiceBtn: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: 4,
  },
  typeChoiceTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 4,
  },
  typeChoiceSub: {
    fontSize: 10,
    textAlign: 'center',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  inputBox: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
  },
  problemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  problemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  problemChipText: {
    fontSize: 12,
  },
  textArea: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    fontSize: 13,
    marginTop: 10,
    textAlignVertical: 'top',
    height: 100,
  },
  gpsAutoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
    marginTop: 10,
  },
  gpsAutoText: {
    fontSize: 13,
    fontWeight: '700',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  mediaActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  mediaActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  photoThumbWrapper: {
    position: 'relative',
    width: 72,
    height: 72,
    borderRadius: 10,
    overflow: 'hidden',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceRecordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 10,
  },
  voiceRecordText: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '800',
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 10,
  },
  paymentOptionText: {
    fontSize: 13,
  },
  wizardFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  prevBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  nextBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 12,
    gap: 6,
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});
