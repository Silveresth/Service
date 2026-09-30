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
import Header from '../../components/Header';
import InteractiveMap from '../../components/InteractiveMap';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import api from '../../api/axios';
import { getCurrentPosition, reverseGeocode } from '../../utils/geo';
import { tr } from '../../i18n';

const JOURS_SEMAINE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const TYPES_LIEU = ['Atelier', 'Garage', 'Boutique / Salon', 'À domicile'];
const MOYENS_TRANSPORT = ['Moto', 'Voiture', 'À pied', 'Transport en commun'];

export default function AtelierScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  // Form states
  const [typeLieu, setTypeLieu] = useState('Atelier');
  const [nomAtelier, setNomAtelier] = useState('');
  const [adresseAtelier, setAdresseAtelier] = useState('');
  const [ville, setVille] = useState('');
  const [telephone, setTelephone] = useState('');
  const [selectedJours, setSelectedJours] = useState(['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']);
  const [moyenTransport, setMoyenTransport] = useState('Moto');
  const [experienceYears, setExperienceYears] = useState('');
  const [estActif, setEstActif] = useState(true);

  // Coordinates
  const [latitude, setLatitude] = useState(6.12558);
  const [longitude, setLongitude] = useState(1.232456);
  const [atelierId, setAtelierId] = useState(null);

  // Chargement initial du profil et de l'atelier (loading vaut déjà true)
  useEffect(() => {
    (async () => {
      try {
        const [profilRes, ateliersRes] = await Promise.all([
          api.get('/prestataire/profil/').catch(() => ({ data: {} })),
          api.get('/ateliers/mes_ateliers/').catch(() => ({ data: [] })),
        ]);

        const p = profilRes.data || {};
        if (p.type_lieu) setTypeLieu(p.type_lieu);
        if (p.nom_atelier) setNomAtelier(p.nom_atelier);
        if (p.adresse) setAdresseAtelier(p.adresse);
        if (p.ville) setVille(p.ville);
        if (p.jours_travail && Array.isArray(p.jours_travail)) setSelectedJours(p.jours_travail);
        if (p.moyen_transport) setMoyenTransport(p.moyen_transport);
        if (p.annees_experience) setExperienceYears(String(p.annees_experience));

        const ateliersList = Array.isArray(ateliersRes.data) ? ateliersRes.data : [];
        if (ateliersList.length > 0) {
          const myAtelier = ateliersList[0];
          setAtelierId(myAtelier.id);
          if (myAtelier.nom) setNomAtelier(myAtelier.nom);
          if (myAtelier.adresse) setAdresseAtelier(myAtelier.adresse);
          if (myAtelier.telephone) setTelephone(myAtelier.telephone);
          if (myAtelier.latitude) setLatitude(parseFloat(myAtelier.latitude));
          if (myAtelier.longitude) setLongitude(parseFloat(myAtelier.longitude));
          if (myAtelier.est_actif !== undefined) setEstActif(myAtelier.est_actif);
        }
      } catch (err) {
        console.warn('[Atelier] Load error:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Ville et adresse réelles déduites de la position (OpenStreetMap), modifiables ensuite
  const appliquerPosition = async (lat, lng) => {
    setLatitude(lat);
    setLongitude(lng);
    const lieu = await reverseGeocode(lat, lng);
    if (lieu?.ville) setVille(lieu.ville);
    if (lieu?.adresse && !adresseAtelier.trim()) setAdresseAtelier(lieu.adresse);
  };

  const handleGetCurrentLocation = async () => {
    setLocating(true);
    try {
      const pos = await getCurrentPosition();
      if (!pos) {
        showToast(tr('Localisation refusée ou indisponible. Autorisez le GPS.'), 'warning');
        return;
      }
      await appliquerPosition(pos.lat, pos.lng);
      showToast(tr('Position GPS détectée avec succès !'), 'success');
    } finally {
      setLocating(false);
    }
  };

  const toggleJour = (jour) => {
    if (selectedJours.includes(jour)) {
      setSelectedJours(selectedJours.filter((j) => j !== jour));
    } else {
      setSelectedJours([...selectedJours, jour]);
    }
  };

  const handleSave = async () => {
    if (!nomAtelier.trim()) {
      showToast(tr('Veuillez renseigner le nom de l\'atelier / établissement.'), 'warning');
      return;
    }

    if (!ville.trim()) {
      showToast(tr('Indiquez votre ville (ou touchez « Utiliser ma position actuelle »).'), 'warning');
      return;
    }
    if (telephone.replace(/\D/g, '').length < 8) {
      showToast(tr('Numéro de téléphone de l\'atelier invalide (8 chiffres minimum).'), 'warning');
      return;
    }

    setSaving(true);
    try {
      const atelierPayload = {
        nom: nomAtelier.trim(),
        adresse: adresseAtelier.trim() || ville.trim(),
        telephone: telephone.trim(),
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        est_actif: estActif,
      };

      if (atelierId) {
        await api.patch(`/ateliers/${atelierId}/`, atelierPayload);
      } else {
        const res = await api.post('/ateliers/', atelierPayload);
        if (res.data?.id) setAtelierId(res.data.id);
      }

      // Update provider profile
      await api.patch('/prestataire/profil/', {
        nom_atelier: nomAtelier.trim(),
        type_lieu: typeLieu,
        adresse: adresseAtelier.trim(),
        ville: ville.trim(),
        jours_travail: selectedJours,
        moyen_transport: moyenTransport,
        annees_experience: parseInt(experienceYears, 10) || 0,
      });

      showToast(tr('Atelier et localisation enregistrés avec succès !'), 'success');
    } catch (err) {
      const d = err.response?.data;
      const detail =
        d && typeof d === 'object' ? d.error || d.detail || Object.values(d).flat().find((v) => typeof v === 'string') : null;
      showToast(detail || tr('Erreur lors de la sauvegarde de votre atelier.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.loadingCenter, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={{ color: theme.textMuted, marginTop: 12 }}>{tr('Chargement de votre atelier...')}</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <Header
        title={tr('Mon Atelier & Localisation')}
        showBack={true}
        navigation={navigation}
      />

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner */}
        <View style={[styles.bannerCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.bannerIconBox}>
            <Ionicons name="storefront" size={26} color="#a855f7" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.bannerTitle, { color: theme.textMain }]}>{tr('Vitrine & Géolocalisation')}</Text>
            <Text style={[styles.bannerSub, { color: theme.textMuted }]}>
              {tr('Positionnez votre atelier sur la carte interactive pour que les clients des alentours vous trouvent facilement.')}
            </Text>
          </View>
        </View>

        {/* Type de lieu */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.textMain }]}>{tr('Type d\'établissement')}</Text>
          <View style={styles.pillRow}>
            {TYPES_LIEU.map((t) => (
              <TouchableOpacity
                key={t}
                style={[
                  styles.pill,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  typeLieu === t && { backgroundColor: theme.primary, borderColor: theme.primary },
                ]}
                onPress={() => setTypeLieu(t)}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: theme.textSub },
                    typeLieu === t && { color: '#ffffff', fontWeight: '800' },
                  ]}
                >
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Nom & Téléphone */}
        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub }]}>{tr('Nom de l\'atelier / Société *')}</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
            placeholder={tr('Ex: Garage Moderne de Lomé, Salon Élégance...')}
            placeholderTextColor={theme.textSub}
            value={nomAtelier}
            onChangeText={setNomAtelier}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub }]}>{tr('Téléphone direct atelier')}</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
            placeholder={tr('Ex: +228 90 00 00 00')}
            placeholderTextColor={theme.textSub}
            keyboardType="phone-pad"
            value={telephone}
            onChangeText={setTelephone}
          />
        </View>

        {/* Ville & Adresse */}
        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub }]}>{tr('Ville *')}</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
            placeholder={tr('Remplie automatiquement avec votre position actuelle')}
            placeholderTextColor={theme.textSub}
            value={ville}
            onChangeText={setVille}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub }]}>{tr('Adresse / Quartier détaillé')}</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
            placeholder={tr('Ex: Bè Klikamé, face pharmacie de la Paix')}
            placeholderTextColor={theme.textSub}
            value={adresseAtelier}
            onChangeText={setAdresseAtelier}
          />
        </View>

        {/* Carte Interactive & GPS */}
        <View style={styles.section}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={[styles.sectionTitle, { color: theme.textMain }]}>{tr('Emplacement sur la carte GPS')}</Text>
            <TouchableOpacity
              style={[styles.gpsBtn, { backgroundColor: theme.primary }]}
              onPress={handleGetCurrentLocation}
              disabled={locating}
            >
              {locating ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="locate" size={16} color="#ffffff" />
                  <Text style={styles.gpsBtnText}>{tr('Utiliser ma position actuelle')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <Text style={{ color: theme.textMuted, fontSize: 12, marginBottom: 10 }}>
            {tr('Appuyez n\'importe où sur la carte pour déplacer l\'emplacement précis de votre atelier.')}
          </Text>

          <View style={[styles.mapContainer, { borderColor: theme.border }]}>
            <InteractiveMap
              center={{ lat: latitude, lng: longitude }}
              zoom={15}
              selectable={true}
              onLocationSelect={(loc) => appliquerPosition(loc.lat, loc.lng)}
              markers={[
                {
                  lat: latitude,
                  lng: longitude,
                  title: nomAtelier || tr('Votre atelier'),
                  snippet: adresseAtelier || ville,
                },
              ]}
              height={260}
            />
          </View>

          <View style={[styles.coordsCard, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <Ionicons name="pin" size={16} color="#10b981" />
            <Text style={{ color: theme.textMuted, fontSize: 12 }}>
              {tr('Coordonnées :')} {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </Text>
          </View>
        </View>

        {/* Jours d'ouverture */}
        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub, marginBottom: 8 }]}>{tr('Jours d\'ouverture')}</Text>
          <View style={styles.pillRow}>
            {JOURS_SEMAINE.map((j) => {
              const active = selectedJours.includes(j);
              return (
                <TouchableOpacity
                  key={j}
                  style={[
                    styles.dayPill,
                    { backgroundColor: theme.surface, borderColor: theme.border },
                    active && { backgroundColor: theme.primary, borderColor: theme.primary },
                  ]}
                  onPress={() => toggleJour(j)}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: theme.textSub },
                      active && { color: '#ffffff', fontWeight: '800' },
                    ]}
                  >
                    {j.substring(0, 3)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Moyen de transport */}
        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub, marginBottom: 8 }]}>{tr('Moyen de déplacement pour interventions')}</Text>
          <View style={styles.pillRow}>
            {MOYENS_TRANSPORT.map((m) => (
              <TouchableOpacity
                key={m}
                style={[
                  styles.pill,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                  moyenTransport === m && { backgroundColor: '#0284c7', borderColor: '#0284c7' },
                ]}
                onPress={() => setMoyenTransport(m)}
              >
                <Text
                  style={[
                    styles.pillText,
                    { color: theme.textSub },
                    moyenTransport === m && { color: '#ffffff', fontWeight: '800' },
                  ]}
                >
                  {tr(m)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Expérience */}
        <View style={styles.section}>
          <Text style={[styles.fieldLabel, { color: theme.textSub }]}>{tr('Années d\'expérience dans le métier')}</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
            placeholder={tr('Ex: 5')}
            placeholderTextColor={theme.textSub}
            keyboardType="numeric"
            value={experienceYears}
            onChangeText={setExperienceYears}
          />
        </View>

        {/* Actif / Ouvert Switch */}
        <View style={[styles.switchCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.switchTitle, { color: theme.textMain }]}>{tr('Atelier actif et visible')}</Text>
            <Text style={[styles.switchSub, { color: theme.textMuted }]}>
              {tr('Désactivez si votre atelier est temporairement fermé aux clients')}
            </Text>
          </View>
          <Switch
            value={estActif}
            onValueChange={setEstActif}
            trackColor={{ false: theme.border, true: '#10b981' }}
            thumbColor="#ffffff"
          />
        </View>

        {/* Bouton Sauvegarder */}
        <TouchableOpacity
          style={[styles.saveBtn, { backgroundColor: theme.primary }, saving && { opacity: 0.7 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
              <Text style={styles.saveBtnText}>{tr('Enregistrer mon Atelier')}</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
    marginBottom: 20,
  },
  bannerIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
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
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  dayPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  gpsBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
  mapContainer: {
    height: 260,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
  },
  coordsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
  },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 24,
    marginTop: 8,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  switchSub: {
    fontSize: 12,
    marginTop: 2,
  },
  saveBtn: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  saveBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
});
