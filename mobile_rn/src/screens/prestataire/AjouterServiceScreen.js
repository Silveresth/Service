import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

export default function AjouterServiceScreen({ navigation, route }) {
  const { serviceId, service } = route.params || {};
  const isEditing = !!serviceId;

  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();

  const [categories, setCategories] = useState([]);
  const [titre, setTitre] = useState(service?.nom || service?.titre || '');
  const [selectedCat, setSelectedCat] = useState(service?.categorie?.id || service?.categorie || '');
  const [prix, setPrix] = useState(service?.prix ? String(service.prix) : '');
  const [description, setDescription] = useState(service?.description || '');
  const [imageUri, setImageUri] = useState(service?.image_url || service?.image || null);
  const [loading, setLoading] = useState(false);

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
        showToast('Permission photo nécessaire pour choisir une image', 'warning');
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
      showToast('Veuillez renseigner un titre de prestation', 'warning');
      return;
    }
    if (!selectedCat) {
      showToast('Veuillez choisir une catégorie', 'warning');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('nom', titre.trim());
      formData.append('titre', titre.trim());
      formData.append('categorie_id', String(selectedCat));
      if (prix) formData.append('prix', prix.trim());
      if (description) formData.append('description', description.trim());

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
        showToast('Prestation mise à jour !', 'success');
      } else {
        await api.post('/services/', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Prestation publiée avec succès !', 'success');
      }

      navigation.goBack();
    } catch (err) {
      console.warn('[AjouterService] Submit error:', err);
      showToast(err.response?.data?.detail || 'Erreur lors de la sauvegarde.', 'error');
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
        title={isEditing ? 'Modifier la prestation' : 'Nouvelle prestation'}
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
                Ajouter une photo de couverture
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Inputs */}
        <View style={{ gap: 14, marginTop: 16 }}>
          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>Titre du service</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Ex: Réparation chauffe-eau & plomberie"
              placeholderTextColor={theme.textSub}
              value={titre}
              onChangeText={setTitre}
            />
          </View>

          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>Catégorie</Text>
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
                        {c.nom}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>Tarif estimé en FCFA (optionnel)</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Ex: 10000"
              placeholderTextColor={theme.textSub}
              keyboardType="numeric"
              value={prix}
              onChangeText={setPrix}
            />
          </View>

          <View>
            <Text style={[styles.label, { color: theme.textMuted }]}>Description de la prestation</Text>
            <TextInput
              style={[
                styles.textArea,
                { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
              ]}
              placeholder="Détaillez vos garanties, le déroulement de l'intervention..."
              placeholderTextColor={theme.textSub}
              multiline
              numberOfLines={4}
              value={description}
              onChangeText={setDescription}
            />
          </View>
        </View>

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
                {isEditing ? 'Enregistrer les modifications' : 'Publier la prestation'}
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
    resizeMode: 'cover',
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
