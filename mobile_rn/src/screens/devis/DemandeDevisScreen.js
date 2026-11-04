/* Devis en photos (client) : 1 à 3 photos du problème, une note vocale ou quelques
   mots ; les artisans proches du métier choisi envoient leur prix. */
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Ecran, Carte, Titre, Bouton, Champ, Puces, GrandChoix, Tuile, erreurApi } from '../../components/ui';
import NoteVocale, { fichierAudio } from '../../components/NoteVocale';
import { CategoryIcon } from '../../utils/categories';
import { getCurrentPosition } from '../../utils/geo';
import ChoixLieu from '../../components/ChoixLieu';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { TEXTE } from '../../theme/mesures';
import api from '../../api/axios';
import { tr } from '../../i18n';

const MAX_PHOTOS = 3;
// Métiers montrés en grandes tuiles avant « Tous les métiers » (ordre du serveur : les plus demandés d'abord)
const NB_METIERS_VISIBLES = 8;

/** Choix du métier : grandes tuiles, puis la liste complète sur demande ; une fois choisi, un seul bloc. */
function ChoixMetier({ categories, valeur, onChange }) {
  const { theme } = useTheme();
  const [tous, setTous] = useState(false);
  const choisie = categories.find((c) => c.id === valeur);
  if (choisie) {
    return (
      <Carte style={s.carteLigne}>
        <CategoryIcon nom={choisie.nom} size={34} color={theme.primary} />
        <Text style={[s.metierChoisi, { color: theme.textMain }]}>{tr(choisie.nom)}</Text>
        <Bouton titre={tr('Changer')} variante="clair" onPress={() => onChange(null)} />
      </Carte>
    );
  }
  if (tous) {
    return (
      <Puces
        options={categories.map((c) => ({ valeur: c.id, label: c.nom }))}
        valeur={valeur}
        onChange={onChange}
      />
    );
  }
  return (
    <View style={s.tuiles}>
      {categories.slice(0, NB_METIERS_VISIBLES).map((c) => (
        <Tuile
          key={c.id}
          titre={tr(c.nom)}
          rendreIcone={({ size, color }) => <CategoryIcon nom={c.nom} size={size} color={color} />}
          onPress={() => onChange(c.id)}
          style={s.tuile}
        />
      ))}
      {categories.length > NB_METIERS_VISIBLES && (
        <Tuile titre={tr('Tous les métiers')} icone="apps" onPress={() => setTous(true)} style={s.tuile} />
      )}
    </View>
  );
}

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
    <Ecran navigation={navigation} titre={tr('Prix sur photo')} bas={<Bouton titre={tr('Envoyer ma demande')} icone="send" onPress={envoyer} chargement={envoi} />}>
      <Carte style={s.carteLigne}>
        <Ionicons name="pricetags" size={34} color={theme.primary} />
        <Text style={[s.texteFlex, { color: theme.textMuted }]}>
          {tr('Prenez le problème en photo. Les artisans proches vous donnent leur prix. Vous choisissez.')}
        </Text>
      </Carte>

      <Titre>{tr('1. Quel métier ?')}</Titre>
      <ChoixMetier categories={categories} valeur={categorie} onChange={setCategorie} />
      {categorie ? (
        <View style={s.ligne}>
          <CategoryIcon nom={categories.find((c) => c.id === categorie)?.nom} size={22} color={theme.primary} />
          <Text style={[s.petit, s.texteFlex, { color: theme.textSub }]}>{tr('Les artisans de ce métier à moins de 30 km seront prévenus.')}</Text>
        </View>
      ) : null}

      <GrandChoix icone="hammer-outline" titre={tr('Petits travaux')} sous={tr('Réparation, entretien')} choisi={!grosTravaux} onPress={() => setGrosTravaux(false)} />
      <GrandChoix icone="business-outline" titre={tr('Gros travaux')} sous={tr('Chantier, construction')} choisi={grosTravaux} onPress={() => setGrosTravaux(true)} />
      {grosTravaux && (
        <View style={s.ligne}>
          <Ionicons name="shield-checkmark" size={22} color={theme.primary} />
          <Text style={[s.petit, s.texteFlex, { color: theme.textSub }]}>
            {tr('Budget de 500 000 FCFA ou plus : seuls les artisans Pro et les entreprises vérifiées pourront répondre.')}
          </Text>
        </View>
      )}

      <Titre sous={`${photos.length}/${MAX_PHOTOS}`}>{tr('2. Photos du problème')}</Titre>
      <View style={s.photos}>
        {photos.map((uri) => (
          <View key={uri}>
            <Image source={{ uri }} style={s.photo} />
            <TouchableOpacity style={s.retirer} onPress={() => setPhotos((p) => p.filter((x) => x !== uri))} accessibilityLabel={tr('Retirer la photo')}>
              <Ionicons name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
        {photos.length < MAX_PHOTOS && (
          <>
            <TouchableOpacity style={[s.photo, s.ajout, { borderColor: theme.border }]} onPress={() => ajouterPhoto(true)}>
              <Ionicons name="camera" size={40} color={theme.primary} />
              <Text style={[s.mini, { color: theme.textMain }]}>{tr('Photo')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[s.photo, s.ajout, { borderColor: theme.border }]} onPress={() => ajouterPhoto(false)}>
              <Ionicons name="images" size={40} color={theme.primary} />
              <Text style={[s.mini, { color: theme.textMain }]}>{tr('Galerie')}</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

      <Titre sous={tr('Parlez ou écrivez (facultatif)')}>{tr('3. Expliquez')}</Titre>
      <NoteVocale uri={note} onChange={setNote} />
      <Champ value={description} onChangeText={setDescription} placeholder={tr('Ex. : fuite sous l’évier depuis hier')} multiline />
      <Titre>{tr('4. Où ?')}</Titre>
      <ChoixLieu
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
  texteFlex: { flex: 1, fontSize: TEXTE.normal, lineHeight: 22 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metierChoisi: { flex: 1, fontSize: 19, fontWeight: '800' },
  tuiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tuile: { flexBasis: '46%' },
  petit: { fontSize: TEXTE.normal },
  mini: { fontSize: TEXTE.normal, fontWeight: '800' },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  photo: { width: 112, height: 112, borderRadius: 16 },
  ajout: { borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6 },
  retirer: { position: 'absolute', top: 4, right: 4, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
});
