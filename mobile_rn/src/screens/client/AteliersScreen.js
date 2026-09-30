/* Ateliers et garages : liste triée par distance réelle ou carte, recherche et filtre
   par ville. Les blocs sont dans ateliers/ (données dans useAteliers). */
import React, { useState } from 'react';
import { View, Text, ScrollView, Linking, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import InteractiveMap from '../../components/InteractiveMap';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { ESPACE, ETAT, TEXTE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useAteliers, { nomPrestataire } from './ateliers/useAteliers';
import { Filtres, CarteAtelier, FicheCarte } from './ateliers/Blocs';

const CENTRE_LOME = { lat: 6.12558, lng: 1.232456 };

export default function AteliersScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useNotification();
  const { user } = useAuth();
  const a = useAteliers();
  const [vueCarte, setVueCarte] = useState(false);
  const [selection, setSelection] = useState(null);
  const [gps, setGps] = useState(null);
  const abonneDrive = user?.client_abonnement?.type_abonnement === 'drive';

  const appeler = (telephone) => {
    if (!telephone) {
      showToast(tr('Numéro non renseigné pour cet atelier'), 'info');
      return;
    }
    Linking.openURL(`tel:${telephone}`);
  };

  // Navigation GPS interne à l'application
  const itineraire = (at) => {
    if (!at.latitude || !at.longitude) {
      showToast(tr('Coordonnées GPS non disponibles pour cet atelier.'), 'warning');
      return;
    }
    setGps({ latitude: at.latitude, longitude: at.longitude, nom: at.nom, adresse: at.adresse, telephone: at.telephone });
  };

  const voirServices = (at) => {
    if (!at.prestataire?.id) return;
    navigation.navigate('Services', { prestataireId: at.prestataire.id, prestataireNom: nomPrestataire(at.prestataire) });
  };

  let centreCarte = CENTRE_LOME;
  if (a.position) centreCarte = { lat: a.position.lat, lng: a.position.lng };
  else if (a.marqueurs.length > 0) centreCarte = { lat: a.marqueurs[0].lat, lng: a.marqueurs[0].lng };

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Ateliers & Garages Agréés')} showBack navigation={navigation} onRefresh={a.recharger} />
      <View style={s.ecran}>
        {abonneDrive && (
          <View style={s.drive}>
            <Ionicons name="car-sport" size={20} color="#ffffff" />
            <Text style={s.driveTexte}>{tr('Formule Plus active : jusqu\'à 10 réservations par jour.')}</Text>
          </View>
        )}

        <Filtres a={a} vueCarte={vueCarte} onBasculerVue={() => setVueCarte(!vueCarte)} />

        {a.chargement ? (
          <View style={s.squelette}>
            <SkeletonList count={4} lines={2} avatar />
          </View>
        ) : vueCarte ? (
          <View style={[s.ecran, s.carte]}>
            <InteractiveMap
              center={centreCarte}
              zoom={13}
              markers={a.marqueurs}
              userLocation={a.position}
              onMarkerSelect={(m) => {
                const trouve = a.filtres.find((at) => at.id === m.id);
                if (trouve) setSelection(trouve);
              }}
              height="100%"
            />
            {selection && (
              <FicheCarte
                atelier={selection}
                bas={insets.bottom + ESPACE.xl}
                onFermer={() => setSelection(null)}
                onGps={() => itineraire(selection)}
                onAppeler={() => appeler(selection.telephone)}
              />
            )}
          </View>
        ) : (
          <ScrollView contentContainerStyle={[s.liste, { paddingBottom: insets.bottom + 100 }]} showsVerticalScrollIndicator={false}>
            <Text style={[s.compte, { color: theme.textMuted }]}>
              {a.filtres.length} {tr('atelier(s) trouvé(s)')}
            </Text>
            {a.filtres.length === 0 ? (
              <View style={s.vide}>
                <Ionicons name="storefront-outline" size={42} color={theme.textSub} style={s.videIcone} />
                <Text style={[s.videTitre, { color: theme.textMain }]}>{tr('Aucun atelier trouvé')}</Text>
                <Text style={[s.videTexte, { color: theme.textMuted }]}>{tr('Essayez de changer les filtres de ville ou votre recherche.')}</Text>
              </View>
            ) : (
              <View style={s.cartes}>
                {a.filtres.map((at) => (
                  <CarteAtelier
                    key={at.id}
                    atelier={at}
                    onGps={() => itineraire(at)}
                    onAppeler={() => appeler(at.telephone)}
                    onServices={() => voirServices(at)}
                  />
                ))}
              </View>
            )}
          </ScrollView>
        )}
      </View>
      <GPSNavigationModal destination={gps} onClose={() => setGps(null)} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  drive: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: ESPACE.l, paddingVertical: ESPACE.s + 2, gap: ESPACE.s + 2, backgroundColor: ETAT.bleu },
  driveTexte: { color: '#ffffff', fontSize: TEXTE.secondaire, fontWeight: '700', flex: 1 },
  squelette: { paddingTop: ESPACE.xs },
  carte: { marginTop: ESPACE.s + 2 },
  liste: { padding: ESPACE.l },
  compte: { fontSize: TEXTE.normal, marginBottom: 14 },
  vide: { alignItems: 'center', justifyContent: 'center', paddingVertical: 50 },
  videIcone: { marginBottom: ESPACE.m },
  videTitre: { fontSize: TEXTE.titre, fontWeight: '800' },
  videTexte: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: 6 },
  cartes: { gap: 14 },
});
