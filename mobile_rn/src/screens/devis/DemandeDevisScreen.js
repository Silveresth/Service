/* Devis en photos (client) : 1 à 3 photos du problème, une note vocale ou quelques
   mots ; les artisans proches du métier choisi envoient leur prix. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, erreurApi } from '../../components/ui';
import NoteVocale, { fichierAudio } from '../../components/NoteVocale';
import { CategoryIcon } from '../../utils/categories';
import { getCurrentPosition } from '../../utils/geo';
import ChoixLieu from '../../components/ChoixLieu';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

const MAX_PHOTOS = 3;

export default function DemandeDevisScreen({ navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [categories, setCategories] = useState([]);
  const [categorie, setCategorie] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [note, setNote] = useState(null);
  const [description, setDescription] = useState('');
  const [position, setPosition] = useState(null);
  const [lieu, setLieu] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [grosTravaux, setGrosTravaux] = useState(false);

  useEffect(() => {
    api.get('/categories/').then((r) => setCategories(Array.isArray(r.data) ? r.data : r.data?.results || [])).catch(() => {});
    getCurrentPosition({ withAddress: true, precise: true }).then((pos) => {
      if (!pos) return;
      setPosition({ ...pos, gps: true });
      setLieu(pos.adresse || '');
    });
  }, []);

  const ajouterPhoto = async (camera) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast(camera ? tr('Autorisez l’appareil photo.') : tr('Autorisez l’accès aux photos.'), 'warning');
      return;
    }
    const options = { mediaTypes: ['images'], quality: 0.6, allowsMultipleSelection: !camera, selectionLimit: MAX_PHOTOS - photos.length };
    const res = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets.map((a) => a.uri)].slice(0, MAX_PHOTOS));
  };

  const envoyer = async () => {
    if (!user) {
      navigation.navigate('Login');
      return;
    }
    if (!categorie) return showToast(tr('Choisissez le type de travaux.'), 'warning');
    if (!photos.length) return showToast(tr('Ajoutez au moins une photo du problème.'), 'warning');
    if (!position) return showToast(tr('Indiquez le lieu : votre position actuelle ou un lieu de la liste.'), 'warning');
    const fd = new FormData();
    fd.append('categorie', String(categorie));
    fd.append('description', description.trim());
    fd.append('lieu', lieu.trim());
    fd.append('latitude', position.lat.toFixed(6));
    fd.append('longitude', position.lng.toFixed(6));
    if (grosTravaux) fd.append('gros_travaux', 'true');
    photos.forEach((uri, i) => fd.append(`photo_${i + 1}`, { uri, name: `photo_${i + 1}.jpg`, type: 'image/jpeg' }));
    if (note) fd.append('note_vocale', fichierAudio(note));
    setEnvoi(true);
    try {
      await api.post('/devis/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      showToast(tr('Demande envoyée : les artisans proches vont proposer leur prix.'), 'success');
      navigation.replace('MesDevis');
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Ecran navigation={navigation} titre={tr('Devis en photos')} bas={<Bouton titre={tr('Recevoir des devis')} icone="send" onPress={envoyer} chargement={envoi} />}>
      <Carte style={s.carteLigne}>
        <Ionicons name="pricetags" size={26} color={theme.primary} />
        <Text style={[s.texteFlex, { color: theme.textMuted }]}>
          {tr('Montrez le problème en photo. Les artisans proches vous envoient leur prix pendant 3 jours : vous choisissez le meilleur.')}
        </Text>
      </Carte>

      <Titre>{tr('1. Le type de travaux')}</Titre>
      <Puces
        options={categories.map((c) => ({ valeur: c.id, label: c.nom }))}
        valeur={categorie}
        onChange={setCategorie}
      />
      {categorie ? (
        <View style={s.ligne}>
          <CategoryIcon nom={categories.find((c) => c.id === categorie)?.nom} size={16} color={theme.primary} />
          <Text style={[s.petit, { color: theme.textSub }]}>{tr('Les artisans de ce métier à moins de 30 km seront prévenus.')}</Text>
        </View>
      ) : null}

      <Puces
        options={[
          { valeur: false, label: tr('Petits travaux'), icone: 'hammer-outline' },
          { valeur: true, label: tr('Gros travaux (chantier)'), icone: 'business-outline' },
        ]}
        valeur={grosTravaux}
        onChange={setGrosTravaux}
      />
      {grosTravaux && (
        <View style={s.ligne}>
          <Ionicons name="shield-checkmark" size={16} color={theme.primary} />
          <Text style={[s.petit, s.texteFlex, { color: theme.textSub }]}>
            {tr('Budget de 500 000 FCFA ou plus : seuls les artisans Pro et les entreprises vérifiées pourront répondre.')}
          </Text>
        </View>
      )}

      <Titre sous={`${photos.length}/${MAX_PHOTOS}`}>{tr('2. Les photos du problème')}</Titre>
      <View style={s.photos}>
        {photos.map((uri) => (
          <View key={uri}>
            <Image source={{ uri }} style={s.photo} />
            <TouchableOpacity style={s.retirer} onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} accessibilityLabel={tr('Retirer la photo')}>
              <Ionicons name="close" size={14} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {photos.length < MAX_PHOTOS && (
          <>
            <TouchableOpacity style={[s.photo, s.ajout, { borderColor: theme.border }]} onPress={() => ajouterPhoto(true)}>
              <Ionicons name="camera" size={26} color={theme.primary} />
              <Text style={[s.mini, { color: theme.textSub }]}>{tr('Prendre')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.photo, s.ajout, { borderColor: theme.border }]} onPress={() => ajouterPhoto(false)}>
              <Ionicons name="images" size={26} color={theme.primary} />
              <Text style={[s.mini, { color: theme.textSub }]}>{tr('Galerie')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <Titre>{tr('3. Expliquez (facultatif)')}</Titre>
      <NoteVocale uri={note} onChange={setNote} />
      <Champ value={description} onChangeText={setDescription} placeholder={tr('Ex. : fuite sous l’évier depuis hier')} multiline />
      <ChoixLieu
              label={tr('Lieu')}
              valeur={position ? { ...position, adresse: lieu } : { adresse: lieu }}
              onChange={(l) => {
                setLieu(l?.adresse || '');
                setPosition(l?.lat ? l : null);
              }}
            />
    </Ecran>
  );
}

const s = StyleSheet.create({
  carteLigne: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  texteFlex: { flex: 1, fontSize: 13 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  petit: { fontSize: 12 },
  mini: { fontSize: 11 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 96, height: 96, borderRadius: 12 },
  ajout: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4 },
  retirer: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
});
