/* Mon atelier et sa localisation : type d'établissement, coordonnées, emplacement GPS,
   jours d'ouverture, déplacement, expérience, visibilité. Les blocs sont dans atelier/. */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Header from '../../components/Header';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT, RAYON } from '../../theme/mesures';
import { tr } from '../../i18n';
import useAtelier from './atelier/useAtelier';
import { Banniere, Champ, Pastilles, Emplacement, InterrupteurActif } from './atelier/Blocs';

const JOURS_SEMAINE = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const TYPES_LIEU = ['Atelier', 'Garage', 'Boutique / Salon', 'À domicile'];
const MOYENS_TRANSPORT = ['Moto', 'Voiture', 'À pied', 'Transport en commun'];

export default function AtelierScreen({ navigation }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const a = useAtelier();

  if (a.chargement) {
    return (
      <View style={[s.ecran, s.centre, { backgroundColor: theme.bg }]}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={[s.chargement, { color: theme.textMuted }]}>{tr('Chargement de votre atelier...')}</Text>
      </View>
    );
  }

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <Header title={tr('Mon Atelier & Localisation')} showBack navigation={navigation} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingBottom: insets.bottom + 100 }]} showsVerticalScrollIndicator={false}>
        <Banniere />

        <Pastilles titreSection={tr('Type d\'établissement')} options={TYPES_LIEU} estChoisi={(t) => a.typeLieu === t} onChoisir={a.setTypeLieu} />

        <Champ libelle={tr('Nom de l\'atelier / Société *')} placeholder={tr('Ex: Garage Moderne de Lomé, Salon Élégance...')} value={a.nom} onChangeText={a.setNom} />
        <Champ libelle={tr('Téléphone direct atelier')} placeholder={tr('Ex: +228 90 00 00 00')} keyboardType="phone-pad" value={a.telephone} onChangeText={a.setTelephone} />
        <Champ libelle={tr('Ville *')} placeholder={tr('Remplie automatiquement avec votre position actuelle')} value={a.ville} onChangeText={a.setVille} />
        <Champ libelle={tr('Adresse / Quartier détaillé')} placeholder={tr('Ex: Bè Klikamé, face pharmacie de la Paix')} value={a.adresse} onChangeText={a.setAdresse} />

        <Emplacement a={a} />

        <Pastilles
          titre={tr('Jours d\'ouverture')}
          options={JOURS_SEMAINE}
          estChoisi={(j) => a.jours.includes(j)}
          onChoisir={a.basculerJour}
          libelle={(j) => tr(j).substring(0, 3)}
          compact
        />
        <Pastilles
          titre={tr('Moyen de déplacement pour interventions')}
          options={MOYENS_TRANSPORT}
          estChoisi={(m) => a.transport === m}
          onChoisir={a.setTransport}
          couleur={ETAT.bleu}
        />

        <Champ libelle={tr('Années d\'expérience dans le métier')} placeholder={tr('Ex: 5')} keyboardType="numeric" value={a.experience} onChangeText={a.setExperience} />

        <InterrupteurActif valeur={a.actif} onChange={a.setActif} />

        <TouchableOpacity style={[s.enregistrer, { backgroundColor: theme.primary }, a.envoi && s.attenue]} onPress={a.enregistrer} disabled={a.envoi}>
          {a.envoi ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={20} color="#ffffff" />
              <Text style={s.enregistrerTexte}>{tr('Enregistrer mon Atelier')}</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  chargement: { marginTop: ESPACE.m },
  contenu: { padding: ESPACE.l },
  enregistrer: { height: 52, borderRadius: RAYON.carte, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: ESPACE.s + 2, marginTop: ESPACE.s },
  attenue: { opacity: 0.7 },
  enregistrerTexte: { color: '#ffffff', fontSize: 16, fontWeight: '800' },
});
