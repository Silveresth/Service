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
import { FenetreLangues, FenetreMentionsLegales } from './compte/FenetresReglages';
import { FenetreFavoris, FenetreAvis, FenetreBloques, FenetreTransactions } from './compte/FenetresListes';
import FenetreTelephone from './compte/FenetreTelephone';
import FenetreSuppression from './compte/FenetreSuppression';
import BandeauVerification from '../prestataire/dashboard/BandeauVerification';
import FenetreVerification from '../prestataire/dashboard/FenetreVerification';

export default function CompteScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const compte = useCompte(navigation);
  const { user, isPrestataire, fidelite } = compte;
  const [fenetre, setFenetre] = useState(null); // langue | favoris | avis | transactions | bloques | legal | suppression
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
        {/* Vérification d'identité de l'artisan (déplacée ici pour alléger le tableau de bord) */}
        {user && isPrestataire && compte.verification && (
          <View style={s.verification}>
            <BandeauVerification statut={compte.verification} onOuvrir={() => setFenetre('verification')} />
          </View>
        )}
        {user && <CarteBascule isPrestataire={isPrestataire} onPress={compte.changerRole} />}
        {user && <InfosPersonnelles />}
        {user && <MenuActivites isPrestataire={isPrestataire} navigation={navigation} />}
        <MenuReglages user={user} isPrestataire={isPrestataire} navigation={navigation} ouvrir={setFenetre} telephone={compte.telephone} />
        {user && <BoutonDeconnexion onPress={compte.deconnecter} />}
      </ScrollView>

      <FenetreLangues visible={fenetre === 'langue'} onFermer={fermer} />
      {/* Montées à l'ouverture : leur liste se charge à ce moment-là */}
      {fenetre === 'favoris' && <FenetreFavoris visible onFermer={fermer} />}
      {fenetre === 'avis' && <FenetreAvis visible onFermer={fermer} isPrestataire={isPrestataire} />}
      {fenetre === 'bloques' && <FenetreBloques visible onFermer={fermer} />}
      {fenetre === 'transactions' && <FenetreTransactions visible onFermer={fermer} />}
      <FenetreMentionsLegales visible={fenetre === 'legal'} onFermer={fermer} />
      <FenetreTelephone telephone={compte.telephone} />
      {fenetre === 'suppression' && <FenetreSuppression visible onFermer={fermer} onSupprime={compte.apresSuppression} />}
      <FenetreVerification
        visible={fenetre === 'verification'}
        onFermer={fermer}
        onSoumis={(statut) => {
          compte.setVerification(statut);
          fermer();
        }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
  verification: { marginTop: 14 },
});
