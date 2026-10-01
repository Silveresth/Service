/* Selfie de vérification d'identité : le serveur impose un geste tiré au hasard,
   la photo est prise avec la caméra AVANT (pas depuis la galerie). L'administrateur
   compare ensuite le visage avec la pièce d'identité et vérifie le geste. */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useNotification } from '../context/NotificationContext';
import { Bouton, erreurApi } from './ui';
import api from '../api/axios';
import { tr } from '../i18n';

export default function SelfieVerification({ uri, onChange }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [defi, setDefi] = useState('');
  const [chargement, setChargement] = useState(false);

  const obtenirDefi = async () => {
    setChargement(true);
    try {
      const r = await api.get('/comptes/kyc-defi/');
      setDefi(r.data.defi);
      onChange(null); // un nouveau geste exige une nouvelle photo
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setChargement(false);
    }
  };

  const prendre = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return showToast(tr('Autorisez l’appareil photo.'), 'warning');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7, cameraType: ImagePicker.CameraType.front });
    if (!res.canceled) onChange(res.assets[0].uri);
  };

  return (
    <View style={[s.boite, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text style={[s.titre, { color: theme.textMain }]}>{tr('Selfie de vérification')}</Text>
      {!defi ? (
        <>
          <Text style={[s.petit, { color: theme.textSub }]}>
            {tr('Pour prouver que c’est bien vous, prenez un selfie en faisant le geste que l’application va vous demander.')}
          </Text>
          <Bouton titre={tr('Afficher le geste à faire')} icone="shuffle" variante="clair" onPress={obtenirDefi} chargement={chargement} />
        </>
      ) : (
        <>
          <View style={[s.defi, { backgroundColor: theme.primaryGlow }]}>
            <Ionicons name="hand-left" size={20} color={theme.primary} />
            <Text style={[s.defiTexte, { color: theme.textMain }]}>{defi}</Text>
          </View>
          <Text style={[s.mini, { color: theme.textSub }]}>{tr('Valable 15 minutes. Visage bien éclairé, sans lunettes de soleil.')}</Text>
          {uri ? (
            <TouchableOpacity onPress={prendre}>
              <Image source={{ uri }} style={s.photo} contentFit="cover" />
              <Text style={[s.reprendre, { color: theme.primary }]}>{tr('Reprendre la photo')}</Text>
            </TouchableOpacity>
          ) : (
            <Bouton titre={tr('Prendre le selfie')} icone="camera" onPress={prendre} />
          )}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  titre: { fontWeight: '800' },
  petit: { fontSize: 12 },
  defiTexte: { fontWeight: '700', flex: 1 },
  mini: { fontSize: 11 },
  reprendre: { fontSize: 12, fontWeight: '700', textAlign: 'center', marginTop: 4 },
  boite: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  defi: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10 },
  photo: { width: 140, height: 180, borderRadius: 12, alignSelf: 'center' },
});
