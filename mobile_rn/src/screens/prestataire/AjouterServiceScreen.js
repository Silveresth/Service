/* Création ou modification d'une prestation. Les blocs sont dans ajouterservice/
   (champs, photos et envoi dans useFormulaireService). */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT } from '../../theme/mesures';
import { tr } from '../../i18n';
import useFormulaireService from './ajouterservice/useFormulaireService';
import { Couverture, Champ, Categories, Galerie, Visibilite } from './ajouterservice/Blocs';

export default function AjouterServiceScreen({ navigation, route }) {
  const { serviceId, service } = route.params || {};
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const f = useFormulaireService({ navigation, serviceId, service });

  return (
    <KeyboardAvoidingView style={[s.ecran, { backgroundColor: theme.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={f.modification ? tr('Modifier la prestation') : tr('Nouvelle prestation')} showBack navigation={navigation} />

      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 90 }]}>
        <Couverture f={f} />

        <View style={s.champs}>
          <Champ libelle={tr('Titre du service')} placeholder={tr('Ex: Réparation chauffe-eau & plomberie')} value={f.titre} onChangeText={f.setTitre} />
          <Categories f={f} />
          <Champ libelle={tr('Tarif estimé en FCFA (optionnel)')} placeholder={tr('Ex: 10000')} keyboardType="numeric" value={f.prix} onChangeText={f.setPrix} />
          <Champ
            libelle={tr('Description de la prestation')}
            placeholder={tr('Détaillez vos garanties, le déroulement de l\'intervention...')}
            zone
            numberOfLines={4}
            value={f.description}
            onChangeText={f.setDescription}
          />
        </View>

        <Galerie f={f} />
        <Visibilite f={f} />

        <TouchableOpacity style={s.envoyer} onPress={f.envoyer} disabled={f.envoi} activeOpacity={0.85}>
          <LinearGradient colors={[ETAT.succes, '#059669']} style={s.envoyerFond} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            {f.envoi ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={s.envoyerTexte}>{f.modification ? tr('Enregistrer les modifications') : tr('Publier la prestation')}</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { padding: ESPACE.l },
  champs: { gap: 14, marginTop: ESPACE.l },
  envoyer: { borderRadius: ESPACE.xl, overflow: 'hidden', marginTop: 24 },
  envoyerFond: { paddingVertical: 15, alignItems: 'center', justifyContent: 'center' },
  envoyerTexte: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
});
