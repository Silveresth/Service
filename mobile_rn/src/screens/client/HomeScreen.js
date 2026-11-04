/* Accueil client « facile pour tous » : une question (« De quoi avez-vous besoin ? »),
   les métiers en grandes tuiles, le bouton « Trouver vite », les artisans proches, les
   autres services et l'aide par téléphone. Les blocs sont dans home/ ; l'écran garde le
   défilement et les cibles du guide (lancé seulement sur demande, depuis « Moi »). */
import React, { useRef, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import ReservationRapide from '../../components/ReservationRapide';
import { useCibleVisite } from '../../components/Visite';
import { BoutonAide } from '../../components/ui';
import useExpressMatch from '../../hooks/useExpressMatch';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE } from '../../theme/mesures';
import useAccueil from './home/useAccueil';
import { BandeauHorsLigne, Salutation, Metiers, BoutonBesoin, ArtisansProches, Modules } from './home/Sections';
import FenetreTrouver from './home/FenetreTrouver';

export default function HomeScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const a = useAccueil();
  const express = useExpressMatch();

  const [serviceRapide, setServiceRapide] = useState(null);
  const [gps, setGps] = useState(null);
  const [trouver, setTrouver] = useState(false);

  // Défilement (le guide fait défiler la page jusqu'à l'élément présenté)
  const defileurRef = useRef(null);
  const positionDefilement = useRef(0);
  const defiler = (delta) => defileurRef.current?.scrollTo({ y: Math.max(0, positionDefilement.current + delta), animated: true });

  // Cibles du guide de découverte (lancé depuis « Moi » → « Revoir le guide »)
  const refCloche = useCibleVisite('cloche');
  const refMetiers = useCibleVisite('metiers', defiler);
  const refTrouver = useCibleVisite('trouver', defiler);
  const refProximite = useCibleVisite('proximite', defiler);
  const refModules = useCibleVisite('modules', defiler);

  const ouvrirTrouver = () => {
    express.reset();
    setTrouver(true);
  };
  // Fermer la fenêtre pendant l'attente annule la demande en cours
  const fermerTrouver = () => {
    express.reset();
    setTrouver(false);
  };
  const choisirMetier = (categorie) => {
    if (!user) {
      setTrouver(false);
      navigation.navigate('Login');
      return;
    }
    express.launch(categorie);
  };

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header navigation={navigation} refCloche={refCloche} />
      {a.horsLigne && <BandeauHorsLigne />}

      <ScrollView
        ref={defileurRef}
        onScroll={(e) => (positionDefilement.current = e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={64}
        contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 110 }]}
        refreshControl={<RefreshControl refreshing={a.rafraichissement} onRefresh={a.rafraichir} tintColor={theme.primary} />}
      >
        <Salutation prenom={user?.first_name} />
        <Metiers cible={refMetiers} metiers={a.metiers} chargement={a.chargement} navigation={navigation} />
        <BoutonBesoin cible={refTrouver} onPress={ouvrirTrouver} />
        <ArtisansProches cible={refProximite} a={a} navigation={navigation} onGps={setGps} onReserver={setServiceRapide} />
        <Modules cible={refModules} navigation={navigation} />
        <BoutonAide />
      </ScrollView>

      <FenetreTrouver
        visible={trouver}
        onFermer={fermerTrouver}
        express={express}
        categories={a.categories}
        onChoisirMetier={choisirMetier}
        onAller={(route, params) => {
          setTrouver(false);
          express.reset();
          navigation.navigate(route, params);
        }}
      />
      <GPSNavigationModal destination={gps} onClose={() => setGps(null)} />
      <ReservationRapide service={serviceRapide} onClose={() => setServiceRapide(null)} navigation={navigation} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
});
