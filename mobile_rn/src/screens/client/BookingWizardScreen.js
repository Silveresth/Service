import React, { useState, useEffect, useRef } from 'react';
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
  Image,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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
  const { showToast } = useNotification();

  const [step, setStep] = useState(1); // 1: Planning, 2: Problème, 3: Localisation, 4: Médias, 5: Paiement
  const [service, setService] = useState(initialService || null);
  const [loadingService, setLoadingService] = useState(!initialService && !!serviceId);

  // Step 1 - Planification
  const [typeDemande, setTypeDemande] = useState('urgente'); // 'urgente' | 'programmee'
  const [dateIntervention, setDateIntervention] = useState(new Date().toISOString().split('T')[0]);
  const [heureIntervention, setHeureIntervention] = useState('09:00');

  // Step 2 - Détails du problème
  const [selectedProblems, setSelectedProblems] = useState([]);
  const [description, setDescription] = useState('');

  // Step 3 - Localisation
  const [lieu, setLieu] = useState('Lomé, Togo');
  const [precisionsLieu, setPrecisionsLieu] = useState('');
  const [seDeplacer, setSeDeplacer] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Step 4 - Médias (Photos de la panne & Note vocale)
  const [photos, setPhotos] = useState([]); // URIs
  const [isRecording, setIsRecording] = useState(false);
  const [voiceDuration, setVoiceDuration] = useState(0);
  const recordTimerRef = useRef(null);

  // Step 5 - Paiement & Confirmation
  const [moyenPaiement, setMoyenPaiement] = useState('TMoney'); // 'TMoney' | 'Flooz' | 'cash'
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

  // Nettoyage de l'intervalle d'enregistrement vocal au démontage
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    };
  }, []);

  const problemOptions = getProblemsForCategory(service?.categorie?.nom || service?.nom || service?.titre);


  const toggleProblem = (p) => {
    setSelectedProblems((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleFetchCurrentGps = async () => {
    setGpsLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showToast('Permission GPS refusée.', 'warning');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (loc?.coords) {
        setLieu(`Lomé (GPS: ${loc.coords.latitude.toFixed(4)}, ${loc.coords.longitude.toFixed(4)})`);
        showToast('Position GPS détectée avec succès !', 'success');
      }
    } catch (e) {
      showToast('Impossible d’acquérir la position GPS.', 'error');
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
        const uris = res.assets.map((a) => a.uri);
        setPhotos((prev) => [...prev, ...uris]);
        showToast(`${uris.length} photo(s) ajoutée(s)`, 'success');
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
        setPhotos((prev) => [...prev, res.assets[0].uri]);
        showToast('Photo capturée avec succès', 'success');
      }
    } catch (e) {
      showToast('Erreur lors de la capture photo.', 'error');
    }
  };

  const handleRemovePhoto = (idx) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  // Voice recording simulation
  const handleToggleVoice = () => {
    if (isRecording) {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      setIsRecording(false);
      showToast(`Note vocale enregistrée (${voiceDuration}s)`, 'success');
    } else {
      setIsRecording(true);
      setVoiceDuration(0);
      recordTimerRef.current = setInterval(() => {
        setVoiceDuration((prev) => prev + 1);
      }, 1000);
    }
  };

  const handleNext = () => {
    setErrorMsg('');
    if (step === 2 && !description.trim() && selectedProblems.length === 0) {
      setErrorMsg('Veuillez sélectionner ou décrire le problème rencontré.');
      return;
    }
    if (step === 3 && !lieu.trim()) {
      setErrorMsg("Veuillez indiquer l'adresse d'intervention.");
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

    try {
      const fullDesc = [
        selectedProblems.length > 0 ? `Pannes signalées: ${selectedProblems.join(', ')}` : '',
        description.trim(),
        photos.length > 0 ? `(${photos.length} photo(s) jointe(s))` : '',
        voiceDuration > 0 ? `(Note vocale de ${voiceDuration}s)` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const payload = {
        service_id: service?.id || serviceId || 1,
        type_demande: typeDemande,
        date_debut: `${dateIntervention}T${heureIntervention}:00Z`,
        lieu: precisionsLieu ? `${lieu} (${precisionsLieu})` : lieu,
        client_se_deplace: seDeplacer,
        moyen_paiement: moyenPaiement,
        description: fullDesc,
      };

      await api.post('/reservations/reserver/', payload).catch(() =>
        api.post('/reservations/', payload)
      );

      showToast('Votre demande de réservation a été transmise avec succès !', 'success');
      navigation.navigate('Reservations');
    } catch (err) {
      console.warn('[Booking] Submit error:', err);
      setErrorMsg(
        err.response?.data?.detail ||
          err.response?.data?.error ||
          'Erreur lors de la réservation. Veuillez réessayer.'
      );
    } finally {
      setSubmitting(false);
    }
  };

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
                    typeDemande === 'programmee' && {
                      borderColor: theme.primary,
                      backgroundColor: 'rgba(2, 132, 199, 0.08)',
                    },
                  ]}
                  onPress={() => setTypeDemande('programmee')}
                >
                  <Ionicons
                    name="calendar"
                    size={22}
                    color={typeDemande === 'programmee' ? theme.primary : theme.textSub}
                  />
                  <Text
                    style={[
                      styles.typeChoiceTitle,
                      { color: typeDemande === 'programmee' ? theme.primary : theme.textMain },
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

            {/* Date & Heure */}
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

              <Text style={[styles.inputLabel, { color: theme.textSub, marginTop: 14 }]}>
                Adresse ou Quartier à Lomé *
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
                  <Text style={[styles.inputLabel, { color: theme.textSub, marginBottom: 8 }]}>
                    Photos ajoutées ({photos.length}) :
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                    {photos.map((uri, idx) => (
                      <View key={idx} style={styles.photoThumbWrapper}>
                        <Image source={{ uri }} style={styles.photoThumb} />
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
                    ? `Enregistrement... ${voiceDuration}s (Appuyer pour arrêter)`
                    : voiceDuration > 0
                    ? `Note vocale enregistrée (${voiceDuration}s) - Réenregistrer`
                    : 'Enregistrer une note vocale'}
                </Text>
              </TouchableOpacity>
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
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Date & Heure</Text>
                <Text style={[styles.summaryVal, { color: theme.textMain }]}>
                  {dateIntervention} à {heureIntervention}
                </Text>
              </View>

              <View style={[styles.summaryRow, { borderBottomColor: theme.border }]}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Lieu</Text>
                <Text style={[styles.summaryVal, { color: theme.textMain }]} numberOfLines={1}>
                  {lieu}
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={{ color: theme.textSub, fontSize: 13 }}>Fichiers joints</Text>
                <Text style={[styles.summaryVal, { color: theme.primary }]}>
                  {photos.length} photo(s) {voiceDuration > 0 ? '+ Note vocale' : ''}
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
                  { id: 'cash', label: 'Paiement en espèces à la livraison', icon: 'cash' },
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
