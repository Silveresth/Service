/* Fiche d'un service : image, onglets (description, prestataire, avis), favori,
   signalement, message et réservation. Les blocs sont dans servicedetail/. */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { SkeletonBlock, SkeletonCard } from '../../components/Skeleton';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import ReservationRapide from '../../components/ReservationRapide';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useFicheService from './servicedetail/useFicheService';
import { ImageService, BarreOnglets, OngletDescription, OngletPrestataire, OngletAvis } from './servicedetail/Onglets';
import FenetreSignalement from './servicedetail/FenetreSignalement';
import FenetreSignaler from '../../components/FenetreSignaler';

function Squelette({ navigation }) {
  const { theme } = useTheme();
  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Service')} showBack navigation={navigation} />
      <View style={s.squelette}>
        <SkeletonBlock height={220} radius={18} />
        <SkeletonBlock width="70%" height={20} />
        <SkeletonBlock width="40%" height={14} />
        <SkeletonCard lines={3} avatar />
        <SkeletonCard lines={2} />
      </View>
    </View>
  );
}

function Introuvable({ navigation }) {
  const { theme } = useTheme();
  return (
    <View style={[s.ecran, s.centre, { backgroundColor: theme.bg }]}>
      <Ionicons name="alert-circle-outline" size={44} color={theme.textSub} style={s.espaceBas} />
      <Text style={[s.introuvable, { color: theme.textMain }]}>{tr('Service introuvable')}</Text>
      <TouchableOpacity style={[s.retour, { backgroundColor: theme.primary }]} onPress={() => navigation.goBack()}>
        <Text style={s.blancGras}>{tr('Retour')}</Text>
      </TouchableOpacity>
    </View>
  );
}

function BoutonEnTete({ icone, taille, couleur, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[s.boutonEnTete, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={onPress}>
      <Ionicons name={icone} size={taille} color={couleur} />
    </TouchableOpacity>
  );
}

export default function ServiceDetailScreen({ navigation, route }) {
  const { id } = route.params || {};
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const f = useFicheService(id, navigation);
  const [onglet, setOnglet] = useState('description');
  const [signalement, setSignalement] = useState(false);
  const [avisSignale, setAvisSignale] = useState(null);
  const [gps, setGps] = useState(null);
  const [serviceRapide, setServiceRapide] = useState(null);

  if (f.enChargement) return <Squelette navigation={navigation} />;
  if (!f.service) return <Introuvable navigation={navigation} />;
  const service = f.service;

  // Actions réservées aux comptes connectés
  const connecte = (message, action) => () => {
    if (!f.user) {
      showToast(message, 'info');
      navigation.navigate('Login');
      return;
    }
    action();
  };

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header
        title={service.nom || service.titre}
        showBack
        navigation={navigation}
        rightAction={
          <View style={s.actionsEnTete}>
            <BoutonEnTete icone={f.favori ? 'heart' : 'heart-outline'} taille={20} couleur={f.favori ? ETAT.danger : theme.textMain} onPress={f.basculerFavori} />
            <BoutonEnTete icone="flag-outline" taille={18} couleur={theme.textSub} onPress={connecte(tr('Connectez-vous pour envoyer un signalement'), () => setSignalement(true))} />
          </View>
        }
      />

      <ScrollView contentContainerStyle={s.contenu}>
        <ImageService service={service} />
        <BarreOnglets actif={onglet} onChoisir={setOnglet} nbAvis={f.avis.length} />
        <View style={s.onglet}>
          {onglet === 'description' && <OngletDescription service={service} />}
          {onglet === 'prestataire' && <OngletPrestataire service={service} note={f.note} atelier={f.atelier} onGps={setGps} />}
          {onglet === 'avis' && <OngletAvis avis={f.avis} note={f.note} onSignaler={(a) => connecte(tr('Connectez-vous pour envoyer un signalement'), () => setAvisSignale(a.id))()} />}
        </View>
      </ScrollView>

      <View style={[s.barre, { backgroundColor: theme.headerBg, borderTopColor: theme.border, paddingBottom: insets.bottom + ESPACE.s + 2 }]}>
        <TouchableOpacity
          style={[s.message, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={connecte(tr('Connectez-vous pour échanger avec l’artisan'), () => navigation.navigate('Chat', { prestataireId: service.prestataire?.id }))}
        >
          <Ionicons name="chatbubbles-outline" size={20} color={theme.textMain} />
          <Text style={[s.messageTexte, { color: theme.textMain }]}>{tr('Message')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={s.reserver}
          onPress={connecte(tr('Connectez-vous pour réserver cette prestation'), () => setServiceRapide(service))}
          activeOpacity={0.85}
        >
          <LinearGradient colors={[ETAT.succes, '#059669']} style={s.reserverFond} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            <Ionicons name="calendar-outline" size={18} color="#ffffff" />
            <Text style={s.reserverTexte}>{tr('Réserver ce service')}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {signalement && <FenetreSignalement prestataireId={service.prestataire?.id} onFermer={() => setSignalement(false)} />}
      {avisSignale && <FenetreSignaler cible={{ type: 'avis', reference: avisSignale }} onFermer={() => setAvisSignale(null)} />}
      <GPSNavigationModal destination={gps} onClose={() => setGps(null)} />
      <ReservationRapide service={serviceRapide} onClose={() => setServiceRapide(null)} navigation={navigation} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center', padding: ESPACE.xl },
  squelette: { padding: ESPACE.l, gap: 14 },
  espaceBas: { marginBottom: ESPACE.m },
  introuvable: { fontSize: 20, fontWeight: '800' },
  retour: { paddingHorizontal: ESPACE.xl, paddingVertical: ESPACE.s + 2, borderRadius: 14, marginTop: ESPACE.l },
  blancGras: { color: '#ffffff', fontWeight: '700' },
  actionsEnTete: { flexDirection: 'row', gap: ESPACE.s },
  boutonEnTete: { width: 38, height: 38, borderRadius: RAYON.champ, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  contenu: { paddingBottom: 110 },
  onglet: { padding: ESPACE.l },
  barre: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: ESPACE.l,
    paddingTop: ESPACE.m,
    gap: ESPACE.m,
  },
  message: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: ESPACE.l, paddingVertical: 13, borderRadius: RAYON.carte, borderWidth: 1, gap: 6 },
  messageTexte: { fontSize: 14, fontWeight: '700' },
  reserver: { flex: 1, borderRadius: RAYON.carte, overflow: 'hidden' },
  reserverFond: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: ESPACE.s },
  reserverTexte: { color: '#ffffff', fontSize: TEXTE.corps, fontWeight: '800' },
});
