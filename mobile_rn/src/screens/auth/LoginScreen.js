/* Connexion : en-tête, messages, formulaire et accès sans compte. Les blocs sont dans
   login/ (actions dans useConnexion, « Mot de passe oublié » dans sa propre fenêtre). */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BoutonLecturePage from '../../components/BoutonLecturePage';
import { useTheme } from '../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../theme/mesures';
import { tr } from '../../i18n';
import useConnexion from './login/useConnexion';
import FormulaireConnexion from './login/FormulaireConnexion';
import FenetreMotDePasseOublie from './login/FenetreMotDePasseOublie';

function Message({ icone, couleur, texte }) {
  return (
    <View style={[s.message, { backgroundColor: teinte(couleur, 0.12), borderColor: couleur }]}>
      <Ionicons name={icone} size={18} color={couleur} />
      <Text style={[s.messageTexte, { color: couleur }]}>{tr(texte)}</Text>
    </View>
  );
}

export default function LoginScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const c = useConnexion(navigation, route);
  const [oubli, setOubli] = useState(false);

  return (
    <KeyboardAvoidingView style={[s.ecran, { backgroundColor: theme.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Lire la page à voix haute */}
      <BoutonLecturePage style={[s.lecture, { top: insets.top + 10 }]} />
      <ScrollView
        contentContainerStyle={[s.contenu, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.entete}>
          <View style={[s.logo, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Ionicons name="briefcase" size={32} color={theme.primary} />
          </View>
          <Text style={[s.titre, { color: theme.textMain }]}>{tr('Service Market')}</Text>
          <Text style={[s.sousTitre, { color: theme.textMuted }]}>{tr('Connectez-vous pour gérer vos services et interventions')}</Text>
        </View>

        {!!c.messageSucces && <Message icone="checkmark-circle" couleur={ETAT.succes} texte={c.messageSucces} />}
        {!!c.erreur && <Message icone="alert-circle" couleur={ETAT.danger} texte={c.erreur} />}

        <FormulaireConnexion c={c} onMotDePasseOublie={() => setOubli(true)} />

        <View style={s.pied}>
          <View style={s.inscription}>
            <Text style={[s.texte, { color: theme.textMuted }]}>{tr('Vous n\'avez pas de compte ?')} </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={[s.texte, s.gras, { color: theme.primary }]}>{tr('S\'inscrire')}</Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={c.passer} style={s.passer}>
            <Text style={[s.passerTexte, { color: theme.textSub }]}>{tr('Continuer sans compte (Mode Découverte) →')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {oubli && (
        <FenetreMotDePasseOublie identifiantInitial={c.identifiant.trim()} onFermer={() => setOubli(false)} onReussi={c.apresReinitialisation} />
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  lecture: { position: 'absolute', right: ESPACE.l, zIndex: 10 },
  contenu: { paddingHorizontal: ESPACE.xl, justifyContent: 'center', minHeight: '100%' },
  entete: { alignItems: 'center', marginBottom: ESPACE.xl },
  logo: { width: 64, height: 64, borderRadius: ESPACE.xl, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: ESPACE.m },
  titre: { fontSize: 22, fontWeight: '900', letterSpacing: -0.3 },
  sousTitre: { fontSize: TEXTE.normal, textAlign: 'center', marginTop: ESPACE.xs, maxWidth: 280, lineHeight: 18 },
  message: { flexDirection: 'row', alignItems: 'center', padding: ESPACE.m, borderRadius: RAYON.champ, borderWidth: 1, gap: ESPACE.s, marginBottom: ESPACE.l },
  messageTexte: { fontSize: TEXTE.normal, fontWeight: '600', flex: 1 },
  pied: { marginTop: 24, alignItems: 'center' },
  inscription: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  texte: { fontSize: TEXTE.normal },
  gras: { fontWeight: '800' },
  passer: { marginTop: 14 },
  passerTexte: { fontSize: TEXTE.secondaire, textAlign: 'center' },
});
