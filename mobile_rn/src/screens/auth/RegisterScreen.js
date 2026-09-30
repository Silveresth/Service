/* Inscription en quatre étapes (profil, identité, coordonnées, sécurité).
   Les blocs sont dans register/ (logique dans useInscription). */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BoutonLecturePage from '../../components/BoutonLecturePage';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../theme/mesures';
import { tr } from '../../i18n';
import useInscription, { NB_ETAPES } from './register/useInscription';
import { EtapeProfil, EtapeIdentite, EtapeCoordonnees, EtapeSecurite } from './register/Etapes';

const TITRES = ['Choisissez votre profil', 'Votre identité', 'Vos coordonnées', 'Sécurité du compte'];
const SOUS_TITRES = [
  'Souhaitez-vous commander un service ou en proposer ?',
  'Indiquez vos nom, prénom et identifiant',
  'Comment pouvons-nous vous joindre à Lomé / Togo ?',
  'Choisissez un mot de passe sécurisé',
];

export default function RegisterScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const i = useInscription(navigation, route);
  const derniere = i.etape === NB_ETAPES;
  const libelleAction = derniere ? tr('Finaliser l\'inscription') : tr('Continuer');

  return (
    <KeyboardAvoidingView style={[s.ecran, { backgroundColor: theme.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Lire la page à voix haute */}
      <BoutonLecturePage style={[s.lecture, { top: insets.top + 10 }]} />
      <ScrollView contentContainerStyle={[s.contenu, { paddingTop: insets.top + ESPACE.l, paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        <View style={s.navigation}>
          <TouchableOpacity style={[s.retour, { backgroundColor: theme.card, borderColor: theme.border }]} onPress={i.precedent}>
            <Ionicons name="arrow-back" size={20} color={theme.textMain} />
          </TouchableOpacity>
          <Text style={[s.etape, { color: theme.textMuted }]}>
            {tr('Étape')} {i.etape} {tr('sur 4')}
          </Text>
        </View>

        <View style={[s.piste, { backgroundColor: theme.border }]}>
          <View style={[s.progression, { backgroundColor: theme.primary, width: `${(i.etape / NB_ETAPES) * 100}%` }]} />
        </View>

        <View style={s.titres}>
          <Text style={[s.titre, { color: theme.textMain }]}>{tr(TITRES[i.etape - 1])}</Text>
          <Text style={[s.sousTitre, { color: theme.textMuted }]}>{tr(SOUS_TITRES[i.etape - 1])}</Text>
        </View>

        {!!i.erreur && (
          <View style={s.erreur}>
            <Ionicons name="alert-circle" size={18} color={ETAT.danger} />
            <Text style={s.erreurTexte}>{tr(i.erreur)}</Text>
          </View>
        )}

        {i.etape === 1 && <EtapeProfil i={i} />}
        {i.etape === 2 && <EtapeIdentite i={i} />}
        {i.etape === 3 && <EtapeCoordonnees i={i} />}
        {i.etape === 4 && <EtapeSecurite i={i} />}

        <TouchableOpacity
          onPress={i.suivant}
          disabled={i.chargement}
          style={[s.valider, { backgroundColor: theme.primary, shadowColor: theme.primary }, i.chargement && s.attenue]}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={libelleAction}
        >
          {i.chargement ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <>
              <Text style={s.validerTexte}>{libelleAction}</Text>
              <Ionicons name={derniere ? 'checkmark-circle' : 'arrow-forward'} size={20} color="#ffffff" />
            </>
          )}
        </TouchableOpacity>

        <View style={s.connexion}>
          <Text style={[s.texte, { color: theme.textMuted }]}>{tr('Vous avez déjà un compte ?')} </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={[s.texte, s.gras, { color: theme.primary }]}>{tr('Se connecter')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  lecture: { position: 'absolute', right: ESPACE.l, zIndex: 10 },
  contenu: { paddingHorizontal: ESPACE.xl, flexGrow: 1 },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: ESPACE.l },
  retour: { width: 38, height: 38, borderRadius: RAYON.champ, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  etape: { fontSize: TEXTE.normal, fontWeight: '700' },
  piste: { height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 24 },
  progression: { height: '100%', borderRadius: 3 },
  titres: { marginBottom: 24 },
  titre: { fontSize: 22, fontWeight: '800', marginBottom: 6 },
  sousTitre: { fontSize: 14, lineHeight: 20 },
  erreur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ESPACE.m,
    borderRadius: 14,
    backgroundColor: teinte(ETAT.danger, 0.12),
    borderWidth: 1,
    borderColor: teinte(ETAT.danger, 0.25),
    marginBottom: ESPACE.l,
    gap: ESPACE.s,
  },
  erreurTexte: { color: '#fca5a5', fontSize: TEXTE.normal, fontWeight: '600', flex: 1 },
  valider: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACE.s,
    minHeight: 54,
    paddingHorizontal: ESPACE.xl,
    borderRadius: RAYON.carte,
    marginTop: ESPACE.m,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  attenue: { opacity: 0.75 },
  validerTexte: { color: '#ffffff', fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  connexion: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 18 },
  texte: { fontSize: 14 },
  gras: { fontWeight: '700' },
});
