/* Liste des services : recherche, catégories, vue « à proximité » (triée par distance)
   ou en grille. Les blocs sont dans services/ (données dans useServices). */
import React, { useState } from 'react';
import { View, Text, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import SkeletonList from '../../components/Skeleton';
import NearbyCard from '../../components/NearbyCard';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import ReservationRapide from '../../components/ReservationRapide';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, TEXTE } from '../../theme/mesures';
import { nomPrestataire, noteAffichee } from '../../utils/reservation';
import { tr } from '../../i18n';
import useServices from './services/useServices';
import { Recherche, Categories, Compteur, CarteGrille } from './services/Blocs';

export default function ServicesScreen({ navigation, route }) {
  const { theme } = useTheme();
  const l = useServices(route);
  const [vue, setVue] = useState('proximite'); // 'proximite' | 'grid'
  const [gps, setGps] = useState(null);
  const [serviceRapide, setServiceRapide] = useState(null);
  const ouvrir = (svc) => navigation.navigate('ServiceDetail', { id: svc.id });
  const resultats = !l.chargement && l.filtres.length > 0;

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header
        title={route.params?.prestataireNom ? tr('Services · {0}', [route.params.prestataireNom]) : tr('Services')}
        showBack
        navigation={navigation}
      />

      <ScrollView
        contentContainerStyle={s.contenu}
        refreshControl={<RefreshControl refreshing={false} onRefresh={l.recharger} tintColor={theme.primary} />}
      >
        <Recherche l={l} vue={vue} onVue={setVue} />
        <Categories l={l} />
        <Compteur l={l} vue={vue} />

        {l.chargement && <SkeletonList count={4} lines={2} media />}

        {!l.chargement && l.filtres.length === 0 && (
          <View style={s.vide}>
            <Ionicons name="search-outline" size={44} color={theme.textSub} style={s.videIcone} />
            <Text style={[s.videTitre, { color: theme.textMain }]}>{tr('Aucun résultat')}</Text>
            <Text style={[s.videTexte, { color: theme.textMuted }]}>{tr('Essayez avec un autre mot-clé ou catégorie')}</Text>
          </View>
        )}

        {resultats && vue === 'grid' && (
          <View style={s.grille}>
            {l.filtres.map((svc) => (
              <CarteGrille key={svc.id} service={svc} onPress={() => ouvrir(svc)} />
            ))}
          </View>
        )}

        {/* Vue « à proximité » (par défaut) : même présentation que l'accueil */}
        {resultats && vue === 'proximite' && (
          <View style={s.liste}>
            {l.proches.map(({ svc, atelier, dist }) => {
              const p = svc.prestataire || {};
              return (
                <NearbyCard
                  key={svc.id}
                  title={svc.nom || svc.titre}
                  subtitle={[nomPrestataire(p), svc.categorie?.nom].filter(Boolean).join(' · ')}
                  photo={svc.image_url || svc.image || p.photo_url}
                  verifie={p.statut_verification === 'verifie'}
                  distanceKm={dist}
                  ville={p.ville}
                  note={noteAffichee(svc.note_avg || p.note_moyenne)}
                  nbAvis={svc.nb_notes}
                  onPress={() => ouvrir(svc)}
                  onGps={
                    atelier?.latitude && atelier?.longitude
                      ? () => setGps({ latitude: atelier.latitude, longitude: atelier.longitude, nom: atelier.nom || nomPrestataire(p), adresse: atelier.adresse, telephone: atelier.telephone })
                      : undefined
                  }
                  onBook={() => setServiceRapide(svc)}
                />
              );
            })}
          </View>
        )}
      </ScrollView>

      <GPSNavigationModal destination={gps} onClose={() => setGps(null)} />
      <ReservationRapide service={serviceRapide} onClose={() => setServiceRapide(null)} navigation={navigation} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l, paddingBottom: 90 },
  vide: { alignItems: 'center', paddingVertical: 50 },
  videIcone: { marginBottom: ESPACE.s + 2 },
  videTitre: { fontSize: 18, fontWeight: '800' },
  videTexte: { fontSize: TEXTE.normal, marginTop: ESPACE.xs },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACE.m },
  liste: { gap: ESPACE.s + 2 },
});
