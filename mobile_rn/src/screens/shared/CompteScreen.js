/* Écran Compte : assemble les blocs de compte/ (données et actions dans useCompte,
   une fenêtre par réglage ou par liste). */
import React, { useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useCompte from './compte/useCompte';
import EnTeteCompte from './compte/EnTeteCompte';
import CarteFidelite from './compte/CarteFidelite';
import InfosPersonnelles from './compte/InfosPersonnelles';
import { CarteBascule, MenuActivites, MenuReglages, BoutonDeconnexion } from './compte/Menus';
import { FenetreThemes, FenetreLangues, FenetreMentionsLegales } from './compte/FenetresReglages';
import { FenetreFavoris, FenetreAvis, FenetreTransactions } from './compte/FenetresListes';
import FenetreTelephone from './compte/FenetreTelephone';

export default function CompteScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const compte = useCompte(navigation);
  const { user, isPrestataire, fidelite } = compte;
  const [fenetre, setFenetre] = useState(null); // theme | langue | favoris | avis | transactions | legal
  const fermer = () => setFenetre(null);

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Mon Compte')} showBack={false} navigation={navigation} />

      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <EnTeteCompte
          user={user}
          isPrestataire={isPrestataire}
          envoiPhoto={compte.envoiPhoto}
          onPhoto={compte.changerPhoto}
          onConnexion={() => navigation.navigate('Login')}
        />
        {user && !isPrestataire && fidelite?.disponible && (
          <CarteFidelite fidelite={fidelite} onPress={() => navigation.navigate('Fidelite')} />
        )}
        {user && <CarteBascule isPrestataire={isPrestataire} onPress={compte.changerRole} />}
        {user && <InfosPersonnelles />}
        {user && <MenuActivites isPrestataire={isPrestataire} navigation={navigation} />}
        <MenuReglages user={user} isPrestataire={isPrestataire} navigation={navigation} ouvrir={setFenetre} telephone={compte.telephone} />
        {user && <BoutonDeconnexion onPress={compte.deconnecter} />}
      </ScrollView>

      <FenetreThemes visible={fenetre === 'theme'} onFermer={fermer} />
      <FenetreLangues visible={fenetre === 'langue'} onFermer={fermer} />
      {/* Montées à l'ouverture : leur liste se charge à ce moment-là */}
      {fenetre === 'favoris' && <FenetreFavoris visible onFermer={fermer} />}
      {fenetre === 'avis' && <FenetreAvis visible onFermer={fermer} isPrestataire={isPrestataire} />}
      {fenetre === 'transactions' && <FenetreTransactions visible onFermer={fermer} />}
      <FenetreMentionsLegales visible={fenetre === 'legal'} onFermer={fermer} />
      <FenetreTelephone telephone={compte.telephone} />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
});
