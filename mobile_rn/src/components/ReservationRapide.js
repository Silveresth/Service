/* Réservation en deux touches : la demande part avec la position GPS, « dès que
   possible », le moyen de paiement choisi et éventuellement une note vocale.
   L'artisan précise ensuite le travail et le prix dans la discussion. */
import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NoteVocale, { fichierAudio } from './NoteVocale';
import { Bouton, Champ, Puces, erreurApi } from './ui';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { useLangue, tr } from '../i18n';
import { getCurrentPosition } from '../utils/geo';
import ChoixLieu from './ChoixLieu';
import { mettreEnAttente, erreurReseau } from '../services/fileAttente';
import api from '../api/axios';
import EviterClavier from './EviterClavier';
import { unSeul } from '../utils/unSeul';

// Espèces en premier et par défaut : le plus simple pour tout le monde
const PAIEMENTS = [
  { valeur: 'Cash', label: 'Espèces', icone: 'cash-outline' },
  { valeur: 'TMoney', label: 'T-Money', icone: 'phone-portrait-outline' },
  { valeur: 'Flooz', label: 'Flooz', icone: 'phone-portrait-outline' },
];

export default function ReservationRapide({ service, onClose, navigation }) {
  // Chaque service ouvre un formulaire neuf (note vocale et texte vides)
  if (!service) return null;
  return <FormulaireRapide key={service.id} service={service} onClose={onClose} navigation={navigation} />;
}

function FormulaireRapide({ service, onClose, navigation }) {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { showToast } = useNotification();
  const { t } = useLangue();
  const insets = useSafeAreaInsets();
  const [position, setPosition] = useState(null);
  const [adresse, setAdresse] = useState('');
  const [paiement, setPaiement] = useState('Cash');
  const [note, setNote] = useState(null);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    getCurrentPosition({ withAddress: true, precise: true }).then((pos) => {
      if (!pos) return;
      setPosition({ ...pos, gps: true });
      setAdresse((a) => a || pos.adresse || '');
    });
  }, []);

  const allerDatePrecise = () => {
    onClose();
    navigation.navigate('BookingWizard', { serviceId: service.id, service });
  };

  const envoyer = () => unSeul('reservation-rapide', async () => {
    if (!user) {
      onClose();
      navigation.navigate('Login');
      return;
    }
    const donnees = {
      service_id: String(service.id),
      type_demande: 'urgente',
      lieu: adresse.trim(),
      notes: texte.trim(),
      moyen_paiement: paiement,
      ...(position ? { latitude: position.lat.toFixed(6), longitude: position.lng.toFixed(6) } : {}),
    };
    const fichiers = note ? [{ champ: 'note_vocale', ...fichierAudio(note) }] : [];
    const fd = new FormData();
    Object.entries(donnees).forEach(([k, v]) => fd.append(k, v));
    fichiers.forEach((f) => fd.append(f.champ, { uri: f.uri, name: f.name, type: f.type }));

    setEnvoi(true);
    try {
      const res = await api.post('/reservations/reserver/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onClose();
      showToast(tr('Demande envoyée. L’artisan va vous écrire.'), 'success');
      navigation.navigate('Chat', { reservationId: res.data?.id });
    } catch (err) {
      if (erreurReseau(err)) {
        await mettreEnAttente({ type: 'reservation', url: '/reservations/reserver/', donnees, fichiers, libelle: service.nom });
        onClose();
        showToast(tr('Pas de réseau : la demande partira dès le retour de la connexion.'), 'info');
        return;
      }
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
    }
  });

  const artisan = service.prestataire?.user
    ? `${service.prestataire.user.first_name || ''} ${service.prestataire.user.last_name || ''}`.trim() || service.prestataire.user.username
    : '';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <EviterClavier>
      <View style={s.fond}>
        <View style={[s.feuille, { backgroundColor: theme.card, borderColor: theme.border, paddingBottom: insets.bottom + 16 }]}>
          <View style={s.entete}>
            <View style={s.flex}>
              <Text style={[s.titre, { color: theme.textMain }]}>{t('rapide.titre')}</Text>
              <Text style={[s.normal, { color: theme.textSub }]} numberOfLines={1}>
                {tr(service.nom)}{artisan ? ` · ${artisan}` : ''}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[s.fermer, { backgroundColor: theme.surface }]} accessibilityRole="button" accessibilityLabel={tr('Fermer')}>
              <Ionicons name="close" size={30} color={theme.textMain} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={s.pile} keyboardShouldPersistTaps="handled">
            <ChoixLieu
              label={t('rapide.adresse')}
              valeur={position ? { ...position, adresse: adresse } : { adresse: adresse }}
              onChange={(l) => {
                setAdresse(l?.adresse || '');
                setPosition(l?.lat ? l : null);
              }}
            />

            <View style={[s.quand, { backgroundColor: theme.primaryGlow, borderColor: theme.primary }]}>
              <Ionicons name="flash" size={28} color={theme.primary} />
              <Text style={[s.quandTexte, { color: theme.textMain }]}>{t('rapide.quand')}</Text>
            </View>
            <TouchableOpacity onPress={allerDatePrecise} style={[s.autreJour, { borderColor: theme.border }]} accessibilityRole="button">
              <Ionicons name="calendar" size={24} color={theme.primary} />
              <Text style={[s.lien, { color: theme.primary }]}>{tr('Plutôt un autre jour')}</Text>
            </TouchableOpacity>

            <View style={s.pile6}>
              <Text style={[s.libelle, { color: theme.textMuted }]}>{t('rapide.paiement')}</Text>
              <Puces options={PAIEMENTS} valeur={paiement} onChange={setPaiement} />
            </View>

            <NoteVocale uri={note} onChange={setNote} />
            <Champ value={texte} onChangeText={setTexte} placeholder={tr('Ou écrivez en quelques mots (facultatif)')} multiline />

            <Text style={[s.explication, { color: theme.textSub }]}>{t('rapide.explication')}</Text>
            <Bouton titre={t('rapide.envoyer')} icone="send" onPress={envoyer} chargement={envoi} />
          </ScrollView>
        </View>
      </View>
      </EviterClavier>
    </Modal>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  normal: { fontSize: 16, marginTop: 2 },
  pile: { gap: 16 },
  pile6: { gap: 8 },
  quandTexte: { fontWeight: '800', flex: 1, fontSize: 19 },
  lien: { fontWeight: '800', fontSize: 18 },
  autreJour: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 56, borderRadius: 16, borderWidth: 2 },
  libelle: { fontSize: 18, fontWeight: '800' },
  explication: { fontSize: 16, textAlign: 'center', lineHeight: 22 },
  fond: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  feuille: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0, padding: 20, maxHeight: '90%' },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  titre: { fontSize: 24, fontWeight: '900' },
  fermer: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  quand: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, minHeight: 60, borderRadius: 16, borderWidth: 2 },
});
