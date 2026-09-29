import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { tr } from '../../i18n';

export default function AjouterServiceScreen({ navigation, route }) {
  const { serviceId, service } = route.params || {};
  const isEditing = !!serviceId;

  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();

  const [categories, setCategories] = useState([]);
  const [titre, setTitre] = useState(service?.nom || service?.titre || '');
  const [selectedCat, setSelectedCat] = useState(service?.categorie?.id || service?.categorie || '');
  // Le backend expose "prix" comme libellé ("Prix sur devis") : on ne pré-remplit que s'il est numérique
  const [prix, setPrix] = useState(typeof service?.prix === 'number' ? String(service.prix) : '');
  const [description, setDescription] = useState(service?.description || '');
  const [imageUri, setImageUri] = useState(service?.image_url || service?.image || null);
  const [disponibilite, setDisponibilite] = useState(service?.disponibilite !== false);
  const [galleryFiles, setGalleryFiles] = useState([]); // nouveaux assets
  const [existingGallery, setExistingGallery] = useState(service?.images || []);
  const [deletedGalleryIds, setDeletedGalleryIds] = useState([]);
  const [loading, setLoading] = useState(false);

  // Mode édition : recharger le service complet (galerie, visibilité…)
  useEffect(() => {
    if (!serviceId) return;
    api
      .get(`/services/${serviceId}/`)
      .then((res) => {
        const s = res.data;
        setTitre(s.nom || '');
        setSelectedCat(s.categorie?.id || '');
        setDescription(s.description || '');
        setDisponibilite(s.disponibilite !== false);
        if (s.image_url) setImageUri(s.image_url);
        setExistingGallery(s.images || []);
      })
      .catch(() => showToast(tr('Erreur lors du chargement du service à modifier.'), 'error'));
  }, [serviceId]);

  const handlePickGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast(tr('Permission photo nécessaire'), 'warning');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets) setGalleryFiles((prev) => [...prev, ...result.assets]);
    } catch (e) {
      console.warn('[ImagePicker] error:', e);
    }
  };

  useEffect(() => {
    api.get('/categories/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setCategories(list);
        if (!selectedCat && list.length > 0) {
          setSelectedCat(list[0].id);
        }
      })
      .catch((err) => console.warn('[AjouterService] Categories fetch error:', err));
  }, []);

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast(tr('Permission photo nécessaire pour choisir une image'), 'warning');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (e) {
      console.warn('[ImagePicker] error:', e);
    }
  };

  const handleSubmit = async () => {
    if (!titre.trim()) {
      showToast(tr('Veuillez renseigner un titre de prestation'), 'warning');
      return;
    }
    if (!selectedCat) {
      showToast(tr('Veuillez choisir une catégorie'), 'warning');
      return;
    }

    setLoading(true);

    // Supprimer les images de galerie retirées (mode édition)
    if (isEditing) {
      for (const imgId of deletedGalleryIds) {
        try {
          await api.post(`/services/${serviceId}/supprimer_image/`, { image_id: imgId });
        } catch (err) {
          console.warn('[AjouterService] delete image error:', err?.message);
        }
      }
    }

    try {
      const formData = new FormData();
      formData.append('nom', titre.trim());
      formData.append('categorie_id', String(selectedCat));
      formData.append('description', description.trim());
      formData.append('disponibilite', disponibilite ? 'true' : 'false');
      if (prix && !Number.isNaN(Number(prix))) formData.append('prix', prix.trim());
      galleryFiles.forEach((f, i) =>
        formData.append('uploaded_images', {
          uri: f.uri,
          name: f.fileName || `galerie_${i}.jpg`,
          type: f.mimeType || 'image/jpeg',
        })
      );

      if (imageUri && !imageUri.startsWith('http')) {
        const filename = imageUri.split('/').pop() || 'photo.jpg';
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : `image/jpeg`;
        formData.append('image', {
          uri: imageUri,
          name: filename,
          type,
        });
      }

      if (isEditing) {
        await api.patch(`/services/${serviceId}/`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast(tr('Prestation mise à jour !'), 'success');
      } else {
        await api.post('/services/', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast(tr('Prestation publiée avec succès !'), 'success');
      }

      navigation.goBack();
    } catch (err) {
      console.warn('[AjouterService] Submit error:', err?.message);
      const d = err.response?.data;
      const firstFieldErr = d && typeof d === 'object' ? Object.values(d).flat().find((v) => typeof v === 'string') : null;
      showToast(d?.detail || d?.error || firstFieldErr || tr('Erreur lors de la publication.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Header
        title={isEditing ? tr('Modifier la prestation') : tr('Nouvelle prestation')}
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Photo Upload Box */}
        <TouchableOpacity
          style={[styles.imagePickerBox, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={handlePickImage}
          activeOpacity={0.8}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.pickedImage} />
          ) : (
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Ionicons name="camera-outline" size={36} color={theme.textSub} />
              <Text style={{ color: theme.textMuted, fontSize: 13, fontWeight: '600' }}>
                {tr('Ajouter une photo de couverture')}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Inputs */}
        <View style={{ gap: 14, marginTop: 16 }}>
          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Titre du service')}</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder={tr('Ex: Réparation chauffe-eau & plomberie')}
              placeholderTextColor={theme.textSub}
              value={titre}
              onChangeText={setTitre}
            />
          </View>

          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Catégorie')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 6 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {categories.map((c) => {
                  const isSelected = String(selectedCat) === String(c.id);
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.catPill,
                        { backgroundColor: theme.surface, borderColor: theme.border },
                        isSelected && { backgroundColor: theme.primary, borderColor: theme.primary },
                      ]}
                      onPress={() => setSelectedCat(c.id)}
                    >
                      <Text
                        style={[
                          styles.catPillText,
                          { color: theme.textMain },
                          isSelected && { color: '#ffffff', fontWeight: '800' },
                        ]}
                      >
                        {tr(c.nom)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Tarif estimé en FCFA (optionnel)')}</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder={tr('Ex: 10000')}
              placeholderTextColor={theme.textSub}
              keyboardType="numeric"
              value={prix}
              onChangeText={setPrix}
            />
          </View>

          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Description de la prestation')}</Text>
            <TextInput
              style={[
                styles.textArea,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder={tr('Détaillez vos garanties, le déroulement de l\'intervention...')}
              placeholderTextColor={theme.textSub}
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
            />
          </View>
        </View>

        {/* Galerie photos supplémentaires */}
        <View style={{ marginTop: 16 }}>
          <Text style={[styles.label, { color: theme.textMuted }]}>{tr('Galerie de photos')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {existingGallery.map((img) => (
              <View key={`e-${img.id}`}>
                <Image source={{ uri: img.image_url || img.image }} style={styles.galleryThumb} />
                <TouchableOpacity
                  style={styles.removeThumb}
                  onPress={() => {
                    setDeletedGalleryIds((prev) => [...prev, img.id]);
                    setExistingGallery((prev) => prev.filter((i) => i.id !== img.id));
                  }}
                >
                  <Ionicons name="close" size={12} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ))}
            {galleryFiles.map((f, idx) => (
              <View key={`n-${idx}`}>
                <Image source={{ uri: f.uri }} style={[styles.galleryThumb, { borderWidth: 2, borderColor: '#10b981' }]} />
                <TouchableOpacity
                  style={styles.removeThumb}
                  onPress={() => setGalleryFiles((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Ionicons name="close" size={12} color="#ffffff" />
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity
              style={[styles.galleryThumb, styles.galleryAdd, { borderColor: theme.border, backgroundColor: theme.card }]}
              onPress={handlePickGallery}
            >
              <Ionicons name="add" size={24} color={theme.textSub} />
            </TouchableOpacity>
          </ScrollView>
        </View>

        {/* Visibilité */}
        <TouchableOpacity
          style={[styles.visibilityRow, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => setDisponibilite((v) => !v)}
          activeOpacity={0.8}
        >
          <Ionicons name={disponibilite ? 'eye' : 'eye-off'} size={20} color={disponibilite ? '#10b981' : '#f59e0b'} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.textMain, fontWeight: '700', fontSize: 14 }}>
              {disponibilite ? tr('Visible par les clients') : tr('Masqué (brouillon)')}
            </Text>
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>{tr('Touchez pour changer la visibilité')}</Text>
          </View>
          <Ionicons name={disponibilite ? 'toggle' : 'toggle-outline'} size={30} color={disponibilite ? '#10b981' : theme.textSub} />
        </TouchableOpacity>

        {/* Submit Button */}
        <TouchableOpacity
          style={styles.submitBtn}
          onPress={handleSubmit}
          disabled={loading}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#10b981', '#059669']}
            style={styles.btnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.btnText}>
                {isEditing ? tr('Enregistrer les modifications') : tr('Publier la prestation')}
              </Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  imagePickerBox: {
    height: 160,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pickedImage: {
    width: '100%',
    height: '100%',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 15,
  },
  textArea: {
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    fontSize: 14,
    textAlignVertical: 'top',
    height: 100,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
  },
  catPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  galleryThumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
  },
  galleryAdd: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeThumb: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 16,
  },
  submitBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 24,
  },
  btnGradient: {
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
});
