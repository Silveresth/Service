/* Inscription en deux étapes : « Vous êtes ? » puis nom, téléphone et mot de passe.
   Les blocs sont dans register/ (logique dans useInscription). */
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BoutonLecturePage from '../../components/BoutonLecturePage';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../theme/mesures';
import { tr } from '../../i18n';
import useInscription from './register/useInscription';
import { EtapeProfil, EtapeInformations } from './register/Etapes';

export default function RegisterScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const i = useInscription(navigation, route);
  const titre = i.etape === 1 ? tr('Vous êtes ?') : i.typeCompte === 'prestataire' ? tr('Votre compte artisan') : tr('Votre compte');

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={[s.contenu, { paddingTop: insets.top + ESPACE.l, paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled">
        <View style={s.navigation}>
          <TouchableOpacity
            style={[s.retour, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={i.precedent}
            accessibilityRole="button"
            accessibilityLabel={tr('Retour')}
          >
            <Ionicons name="arrow-back" size={28} color={theme.textMain} />
          </TouchableOpacity>
          {/* Étapes en points : pas besoin de lire */}
          <View style={s.points}>
            {[1, 2].map((n) => (
              <View key={n} style={[s.point, { backgroundColor: n <= i.etape ? theme.primary : theme.border }]} />
            ))}
          </View>
          <BoutonLecturePage avecTexte />
        </View>

        <Text style={[s.titre, { color: theme.textMain }]}>{titre}</Text>

        {!!i.erreur && (
          <View style={s.erreur} accessibilityLiveRegion="polite">
            <Ionicons name="alert-circle" size={28} color={ETAT.danger} />
            <Text style={[s.erreurTexte, { color: theme.textMain }]}>{tr(i.erreur)}</Text>
          </View>
        )}

        {i.etape === 1 && <EtapeProfil i={i} />}
        {i.etape === 2 && (
          <>
            <EtapeInformations i={i} />
            <TouchableOpacity
              onPress={i.envoyer}
              disabled={i.chargement}
              style={[s.valider, { backgroundColor: theme.primary }, i.chargement && s.attenue]}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {i.chargement ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={30} color="#ffffff" />
                  <Text style={s.validerTexte}>{tr('Créer mon compte')}</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}

        <View style={s.connexion}>
          <Text style={[s.texte, { color: theme.textMuted }]}>{tr('Vous avez déjà un compte ?')}</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            style={[s.boutonConnexion, { borderColor: theme.primary }]}
            accessibilityRole="button"
          >
            <Ionicons name="log-in" size={24} color={theme.primary} />
            <Text style={[s.boutonConnexionTexte, { color: theme.primary }]}>{tr('Entrer dans mon compte')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { paddingHorizontal: ESPACE.xl, flexGrow: 1 },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  retour: { width: 52, height: 52, borderRadius: RAYON.champ, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  points: { flexDirection: 'row', gap: 10 },
  point: { width: 40, height: 10, borderRadius: 5 },
  titre: { fontSize: 30, fontWeight: '900', marginBottom: 22 },
  erreur: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: RAYON.carte,
    backgroundColor: teinte(ETAT.danger, 0.12),
    borderWidth: 2,
    borderColor: ETAT.danger,
    marginBottom: 20,
    gap: 10,
  },
  erreurTexte: { fontSize: TEXTE.corps, fontWeight: '700', flex: 1, lineHeight: 24 },
  valider: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 66, borderRadius: 18, marginTop: 26 },
  attenue: { opacity: 0.75 },
  validerTexte: { color: '#ffffff', fontSize: 21, fontWeight: '900' },
  connexion: { alignItems: 'center', gap: 10, marginTop: 32 },
  texte: { fontSize: TEXTE.corps },
  boutonConnexion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 56, alignSelf: 'stretch', borderRadius: 16, borderWidth: 2 },
  boutonConnexionTexte: { fontSize: TEXTE.corps, fontWeight: '800' },
});
