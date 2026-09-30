/* Portfolio de réalisations : ajout de photos et suppression. */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import api from '../../../api/axios';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import { apiError, getMediaUrl } from '../../../utils/reservation';
import { pieceJointe } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';

const VIOLET = '#7c3aed';

export default function FenetrePortfolio({ visible, onFermer, realisations, setRealisations, onMedia }) {
  const { theme } = useTheme();
  const { showToast, showConfirm } = useNotification();
  const [fichiers, setFichiers] = useState([]);
  const [description, setDescription] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const choisir = async (camera) => {
    try {
      const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return showToast(tr('Permission requise.'), 'warning');
      const res = camera
        ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
      if (!res.canceled && res.assets) setFichiers((p) => [...p, ...res.assets]);
    } catch (e) {
      showToast(tr('Erreur lors de la sélection.'), 'error');
    }
  };

  const ajouter = async () => {
    if (!fichiers.length) return showToast(tr('Sélectionnez au moins une image.'), 'warning');
    setEnvoi(true);
    try {
      const data = new FormData();
      fichiers.forEach((f, i) => data.append('uploaded_portfolio', pieceJointe(f, `portfolio_${i}`)));
      data.append('description', description);
      const res = await api.post('/prestataires/ajouter_portfolio/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setRealisations((p) => [...p, ...(res.data?.portfolio || [])]);
      setFichiers([]);
      setDescription('');
      showToast(tr('Images ajoutées au portfolio !'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Erreur lors de l\'ajout.')), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  const supprimer = async (id) => {
    if (!(await showConfirm(tr('Supprimer cette réalisation du portfolio ?'), tr('Supprimer')))) return;
    try {
      await api.post('/prestataires/supprimer_portfolio/', { portfolio_id: id });
      setRealisations((p) => p.filter((i) => i.id !== id));
      showToast(tr('Image supprimée.'), 'info');
    } catch (e) {
      showToast(apiError(e, tr('Erreur lors de la suppression.')), 'error');
    }
  };

  const bordure = { borderColor: teinte(ETAT.violet, 0.4), backgroundColor: theme.card };
  return (
    <Fenetre visible={visible} titre={tr('Mon Portfolio de Réalisations')} onFermer={onFermer}>
      <ScrollView>
        <View style={[commun.boiteMedias, s.ajout, { backgroundColor: theme.surface }]}>
          <Text style={[s.titreAjout, { color: theme.textMuted }]}>{tr('Ajouter des réalisations')}</Text>
          {fichiers.length > 0 && (
            <View style={s.selection}>
              {fichiers.map((f, idx) => (
                <View key={f.uri}>
                  <Image source={{ uri: f.uri }} style={[commun.vignette, s.vignetteChoisie]} />
                  <TouchableOpacity style={s.retirer} onPress={() => setFichiers((p) => p.filter((_, i) => i !== idx))} accessibilityLabel={tr('Retirer la photo')}>
                    <Ionicons name="close" size={12} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
          <View style={s.boutons}>
            <TouchableOpacity style={[commun.boutonChoisir, bordure]} onPress={() => choisir(false)} accessibilityRole="button">
              <Ionicons name="images" size={20} color={ETAT.violet} />
              <Text style={[s.boutonTexte, { color: theme.textMuted }]}>{tr('Galerie')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[commun.boutonChoisir, bordure]} onPress={() => choisir(true)} accessibilityRole="button">
              <Ionicons name="camera" size={20} color={ETAT.violet} />
              <Text style={[s.boutonTexte, { color: theme.textMuted }]}>{tr('Appareil')}</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={[commun.champ, s.description, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
            placeholder={tr('Description (ex: Pose de carrelage salon)')}
            placeholderTextColor={theme.textSub}
            value={description}
            onChangeText={setDescription}
          />
          <Text style={[s.compte, { color: fichiers.length ? ETAT.violet : theme.textSub }]}>
            {fichiers.length} {tr('image(s) sélectionnée(s)')}
          </Text>
          <TouchableOpacity
            style={[commun.boutonValider, s.boutonAjouter, { backgroundColor: fichiers.length ? VIOLET : theme.border }]}
            onPress={ajouter}
            disabled={envoi || !fichiers.length}
            accessibilityRole="button"
          >
            {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={commun.boutonValiderTexte}>{tr('Ajouter au portfolio')}</Text>}
          </TouchableOpacity>
        </View>

        {realisations.length === 0 ? (
          <View style={s.vide}>
            <Ionicons name="camera-outline" size={30} color={theme.textSub} />
            <Text style={[s.videTexte, { color: theme.textSub }]}>{tr('Portfolio vide. Ajoutez vos premières réalisations !')}</Text>
          </View>
        ) : (
          <View style={s.grille}>
            {realisations.map((item) => {
              const url = getMediaUrl(item.image_url || item.image);
              return (
                <View key={item.id} style={s.element}>
                  <TouchableOpacity style={s.plein} onPress={() => onMedia({ url, type: 'image' })}>
                    <Image source={{ uri: url }} style={s.image} />
                  </TouchableOpacity>
                  <TouchableOpacity style={s.supprimer} onPress={() => supprimer(item.id)} accessibilityLabel={tr('Supprimer')}>
                    <Ionicons name="trash" size={12} color="#ffffff" />
                  </TouchableOpacity>
                  {!!item.description && <Text style={s.legende} numberOfLines={1}>{item.description}</Text>}
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  ajout: { marginTop: 0 },
  titreAjout: { fontSize: TEXTE.secondaire, fontWeight: '700', marginBottom: ESPACE.s + 2 },
  selection: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s, marginBottom: ESPACE.s + 2 },
  vignetteChoisie: { borderWidth: 2, borderColor: ETAT.violet },
  retirer: { position: 'absolute', top: 2, right: 2, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  boutons: { flexDirection: 'row', gap: ESPACE.s },
  boutonTexte: { fontSize: TEXTE.petit, fontWeight: '700' },
  description: { marginTop: ESPACE.s + 2 },
  compte: { fontSize: TEXTE.petit, fontWeight: '700', marginTop: ESPACE.s },
  boutonAjouter: { marginTop: ESPACE.s + 2 },
  vide: { alignItems: 'center', padding: 24 },
  videTexte: { fontSize: TEXTE.secondaire, marginTop: 6 },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.s },
  element: { width: '31.5%', aspectRatio: 1, borderRadius: RAYON.champ, overflow: 'hidden' },
  plein: { flex: 1 },
  image: { width: '100%', height: '100%' },
  supprimer: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(239,68,68,0.9)', alignItems: 'center', justifyContent: 'center' },
  legende: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.65)', color: '#ffffff', fontSize: TEXTE.mini, paddingHorizontal: 5, paddingVertical: 3 },
});
