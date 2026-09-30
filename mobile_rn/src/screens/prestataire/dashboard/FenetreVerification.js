/* Dossier de vérification d'identité du prestataire : pièce recto / verso, selfie avec
   le geste imposé, diplôme et photo de l'atelier (facultatifs). */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import SelfieVerification from '../../../components/SelfieVerification';
import api from '../../../api/axios';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { apiError } from '../../../utils/reservation';
import { pieceJointe } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';

const DOCUMENTS = [
  { cle: 'recto', champ: 'document_identite', label: "Pièce d'identité — RECTO *", couleur: ETAT.info },
  { cle: 'verso', champ: 'document_identite_verso', label: "Pièce d'identité — VERSO *", couleur: ETAT.info },
  { cle: 'certificat', champ: 'document_certification', label: 'Diplôme / Attestation (optionnel)', couleur: ETAT.succes },
  { cle: 'atelier', champ: 'photo_atelier', label: 'Photo de votre atelier ou de vos outils (optionnel)', couleur: '#8b5cf6' },
];

function ChoixDocument({ doc, valeur, onChange }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const choisir = async (camera) => {
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return showToast(tr('Permission requise.'), 'warning');
      const res = camera ? await ImagePicker.launchCameraAsync({ quality: 0.8 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!res.canceled && res.assets?.[0]) onChange(res.assets[0]);
    } catch (e) {
      showToast(tr('Erreur lors de la sélection.'), 'error');
    }
  };
  const bordure = { borderColor: teinte(doc.couleur, 0.4), backgroundColor: theme.surface };
  return (
    <View style={s.document}>
      <Text style={[commun.libelleChamp, { color: theme.textMain }]}>{tr(doc.label)}</Text>
      {valeur && (
        <View style={[s.apercu, { backgroundColor: theme.surface }]}>
          <Image source={{ uri: valeur.uri }} style={s.apercuImage} />
          <Text style={[s.apercuNom, { color: theme.textMain }]} numberOfLines={1}>{valeur.fileName || tr('Document sélectionné')}</Text>
          <TouchableOpacity onPress={() => onChange(null)} accessibilityLabel={tr('Retirer')}>
            <Ionicons name="close-circle" size={20} color={ETAT.danger} />
          </TouchableOpacity>
        </View>
      )}
      <View style={s.boutons}>
        <TouchableOpacity style={[commun.boutonChoisir, bordure]} onPress={() => choisir(false)} accessibilityRole="button">
          <Ionicons name="images" size={20} color={doc.couleur} />
          <Text style={[s.boutonTexte, { color: theme.textMuted }]}>{tr('Galerie')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[commun.boutonChoisir, bordure]} onPress={() => choisir(true)} accessibilityRole="button">
          <Ionicons name="camera" size={20} color={doc.couleur} />
          <Text style={[s.boutonTexte, { color: theme.textMuted }]}>{tr('Appareil photo')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function FenetreVerification({ visible, onFermer, onSoumis }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [documents, setDocuments] = useState({});
  const [selfie, setSelfie] = useState(null); // uri (caméra avant)
  const [envoi, setEnvoi] = useState(false);

  const soumettre = async () => {
    if (!documents.recto || !documents.verso) return showToast(tr("Photographiez le recto ET le verso de votre pièce d'identité."), 'warning');
    if (!selfie) return showToast(tr('Prenez le selfie avec le geste demandé.'), 'warning');
    setEnvoi(true);
    try {
      const data = new FormData();
      DOCUMENTS.forEach((d) => documents[d.cle] && data.append(d.champ, pieceJointe(documents[d.cle], d.cle)));
      data.append('selfie', { uri: selfie, name: 'selfie.jpg', type: 'image/jpeg' });
      const res = await api.post('/prestataires/soumettre_kyc/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setDocuments({});
      setSelfie(null);
      showToast(tr('Dossier KYC soumis ! En attente de validation (24-48h).'), 'success');
      onSoumis(res.data?.statut_verification || 'en_cours');
    } catch (e) {
      showToast(apiError(e, tr('Impossible de soumettre le dossier. Réessayez.')), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Fenetre visible={visible} titre={tr('Vérification d\'identité (KYC)')} onFermer={onFermer}>
      <Text style={[s.intro, { color: theme.textMuted }]}>
        {tr('Votre dossier sera examiné dans les 24-48h. Vous recevrez une notification dès la validation.')}
      </Text>
      <ScrollView style={s.defilement} keyboardShouldPersistTaps="handled">
        {DOCUMENTS.map((d) => (
          <ChoixDocument key={d.cle} doc={d} valeur={documents[d.cle]} onChange={(v) => setDocuments((p) => ({ ...p, [d.cle]: v }))} />
        ))}
        <SelfieVerification uri={selfie} onChange={setSelfie} />
        <TouchableOpacity style={[commun.boutonValider, { backgroundColor: ETAT.succes, marginTop: ESPACE.m }]} onPress={soumettre} disabled={envoi} accessibilityRole="button">
          {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={commun.boutonValiderTexte}>{tr('Soumettre le dossier')}</Text>}
        </TouchableOpacity>
      </ScrollView>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  intro: { fontSize: TEXTE.secondaire, lineHeight: 17, marginBottom: ESPACE.m + 2 },
  defilement: { maxHeight: 520 },
  document: { marginBottom: ESPACE.m + 2 },
  apercu: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2, padding: ESPACE.s, borderRadius: RAYON.champ, marginBottom: ESPACE.s },
  apercuImage: { width: 44, height: 44, borderRadius: RAYON.petit },
  apercuNom: { fontSize: TEXTE.secondaire, flex: 1 },
  boutons: { flexDirection: 'row', gap: ESPACE.s },
  boutonTexte: { fontSize: TEXTE.petit, fontWeight: '700' },
});
