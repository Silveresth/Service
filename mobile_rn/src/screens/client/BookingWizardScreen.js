/* Assistant de réservation en cinq étapes : assemble les blocs de booking/
   (données et envoi dans useAssistantReservation, médias dans useMedias). */
import React from 'react';
import { View, Text, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE } from '../../theme/mesures';
import { tr } from '../../i18n';
import useAssistantReservation from './booking/useAssistantReservation';
import { EnTeteEtape, BoutonsEtapes } from './booking/Navigation';
import { EtapePlanning, EtapeProbleme, EtapeLieu } from './booking/EtapesDemande';
import EtapeMedias from './booking/EtapeMedias';
import EtapePaiement from './booking/EtapePaiement';

export default function BookingWizardScreen({ navigation, route }) {
  const { serviceId, service: serviceInitial } = route.params || {};
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const a = useAssistantReservation({ navigation, serviceId, serviceInitial });

  if (a.chargementService) {
    return (
      <View style={[s.ecran, s.centre, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[s.chargement, { color: theme.textMuted }]}>{tr('Chargement du service…')}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={[s.ecran, { backgroundColor: theme.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={tr('Réserver une prestation')} showBack navigation={navigation} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 100 }]} keyboardShouldPersistTaps="handled">
        <EnTeteEtape etape={a.etape} service={a.service} erreur={a.erreur} />

        {a.etape === 1 && <EtapePlanning a={a} />}
        {a.etape === 2 && <EtapeProbleme a={a} />}
        {a.etape === 3 && <EtapeLieu a={a} />}
        {a.etape === 4 && <EtapeMedias m={a.medias} />}
        {a.etape === 5 && <EtapePaiement a={a} />}

        <BoutonsEtapes etape={a.etape} envoi={a.envoi} onPrecedent={a.precedent} onSuivant={a.suivant} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  chargement: { marginTop: ESPACE.m },
  contenu: { padding: ESPACE.l },
});
