import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Switch,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';

export default function AtelierScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();

  const [atelier, setAtelier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [nom, setNom] = useState('');
  const [adresse, setAdresse] = useState('');
  const [telephone, setTelephone] = useState('');
  const [horaires, setHoraires] = useState('Lun - Sam : 08h00 - 18h30');
  const [estActif, setEstActif] = useState(true);

  useEffect(() => {
    api.get('/ateliers/')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        if (list.length > 0) {
          const myAtelier = list[0];
          setAtelier(myAtelier);
          setNom(myAtelier.nom || '');
          setAdresse(myAtelier.adresse || '');
          setTelephone(myAtelier.telephone || '');
          setHoraires(myAtelier.horaires || 'Lun - Sam : 08h00 - 18h30');
          setEstActif(myAtelier.est_actif ?? true);
        }
      })
      .catch((err) => console.warn('[Atelier] Fetch error:', err))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!nom.trim()) {
      showToast("Veuillez renseigner le nom de l'atelier", 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nom: nom.trim(),
        adresse: adresse.trim(),
        telephone: telephone.trim(),
        horaires: horaires.trim(),
        est_actif: estActif,
      };

      if (atelier?.id) {
        await api.patch(`/ateliers/${atelier.id}/`, payload);
        showToast('Atelier mis à jour avec succès', 'success');
      } else {
        const res = await api.post('/ateliers/', payload);
        setAtelier(res.data);
        showToast('Atelier enregistré avec succès', 'success');
      }
    } catch (err) {
      console.warn('[Atelier] Save error:', err);
      showToast('Erreur lors de la sauvegarde.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title="Mon Atelier"
        showBack={true}
        navigation={navigation}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 90 }}>
        {/* Banner */}
        <View style={[styles.banner, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.bannerIconBox}>
            <Ionicons name="storefront" size={26} color="#a855f7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerTitle, { color: theme.textMain }]}>Visibilité de votre Atelier</Text>
            <Text style={[styles.bannerSub, { color: theme.textMuted }]}>
              Permettez aux clients de vous localiser facilement à Lomé et de visiter votre garage ou atelier.
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={theme.primary} />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <View>
              <Text style={[styles.label, { color: theme.textMuted }]}>Nom de l'atelier</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Ex: Garage Mécanique Moderne"
                placeholderTextColor={theme.textSub}
                value={nom}
                onChangeText={setNom}
              />
            </View>

            <View>
              <Text style={[styles.label, { color: theme.textMuted }]}>Adresse & Quartier</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Ex: Lomé, Agoè Assiyéyé près de la station"
                placeholderTextColor={theme.textSub}
                value={adresse}
                onChangeText={setAdresse}
              />
            </View>

            <View>
              <Text style={[styles.label, { color: theme.textMuted }]}>Téléphone atelier</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Ex: +228 90 00 00 00"
                placeholderTextColor={theme.textSub}
                keyboardType="phone-pad"
                value={telephone}
                onChangeText={setTelephone}
              />
            </View>

            <View>
              <Text style={[styles.label, { color: theme.textMuted }]}>Horaires d'ouverture</Text>
              <TextInput
                style={[
                  styles.input,
                  { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain },
                ]}
                placeholder="Ex: Lun - Sam : 08h00 - 18h30"
                placeholderTextColor={theme.textSub}
                value={horaires}
                onChangeText={setHoraires}
              />
            </View>

            {/* Active switch */}
            <View style={[styles.switchRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.switchTitle, { color: theme.textMain }]}>Atelier ouvert aux clients</Text>
                <Text style={{ color: theme.textMuted, fontSize: 12 }}>
                  Rendre visible dans la recherche d'ateliers
                </Text>
              </View>
              <Switch
                value={estActif}
                onValueChange={setEstActif}
                trackColor={{ false: '#334155', true: '#10b981' }}
              />
            </View>

            {/* Save Button */}
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#10b981', '#059669']}
                style={styles.saveGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.saveBtnText}>Enregistrer mon atelier</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
    marginBottom: 16,
  },
  bannerIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  bannerSub: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 8,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 18,
  },
  saveGradient: {
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
});
