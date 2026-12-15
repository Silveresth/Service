/* Accueil client : « J'ai besoin d'un artisan » (parler ou choisir un métier), modules,
   services proches, catégories et services recommandés. Les blocs sont dans home/ ; l'écran garde le
   défilement et le guide de découverte. */
import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import GPSNavigationModal from '../../components/GPSNavigationModal';
import ReservationRapide from '../../components/ReservationRapide';
import { useVisite, useCibleVisite } from '../../components/Visite';
import useExpressMatch from '../../hooks/useExpressMatch';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE } from '../../theme/mesures';
import useAccueil from './home/useAccueil';
import { ETAPES_CLIENT } from './home/constantes';
import { BandeauHorsLigne, CarteBesoin, Modules, ServicesProches, Categories, ServicesRecommandes } from './home/Sections';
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

  // Guide de découverte : cibles, puis lancement à la première visite (ou sur demande)
  const refCloche = useCibleVisite('cloche');
  const refProximite = useCibleVisite('proximite', defiler);
  const refTrouver = useCibleVisite('trouver', defiler);
  const refModules = useCibleVisite('modules', defiler);
  const refCategories = useCibleVisite('categories', defiler);
  const { active: visiteActive, dejaVue, demarrer } = useVisite();

  useEffect(() => {
    if (a.chargement || visiteActive) return undefined;
    let annule = false;
    (async () => {
      if (!(await dejaVue('client'))) {
        if (annule) return;
        defileurRef.current?.scrollTo({ y: 0, animated: false });
        setTimeout(() => !annule && demarrer('client', ETAPES_CLIENT), 600);
      }
    })();
    return () => {
      annule = true;
    };
  }, [a.chargement, visiteActive, dejaVue, demarrer]);

  // « Parler » : décrire son problème (dictée au clavier) dans la recherche guidée
  const parler = () => navigation.navigate('SmartMatch', { mode: 'guided', dicter: true });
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
        contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={<RefreshControl refreshing={a.rafraichissement} onRefresh={a.rafraichir} tintColor={theme.primary} />}
      >
        <CarteBesoin cible={refTrouver} onParler={parler} onMetiers={ouvrirTrouver} />
        <Modules cible={refModules} navigation={navigation} />
        <ServicesProches cible={refProximite} a={a} navigation={navigation} onGps={setGps} onReserver={setServiceRapide} />
        <Categories cible={refCategories} colonnes={a.colonnesCategories} navigation={navigation} />
        <ServicesRecommandes services={a.services} navigation={navigation} onReserver={setServiceRapide} />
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
