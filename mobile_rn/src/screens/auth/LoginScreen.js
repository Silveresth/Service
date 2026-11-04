/* Connexion « facile pour tous » : un titre, le numéro de téléphone et le mot de passe,
   un gros bouton « Entrer », puis « Créer un compte » bien visible. Les blocs sont dans
   login/ (actions dans useConnexion, « Mot de passe oublié » dans sa propre fenêtre). */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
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
  const { theme } = useTheme();
  return (
    <View style={[s.message, { backgroundColor: teinte(couleur, 0.12), borderColor: couleur }]} accessibilityLiveRegion="polite">
      <Ionicons name={icone} size={28} color={couleur} />
      <Text style={[s.messageTexte, { color: theme.textMain }]}>{tr(texte)}</Text>
    </View>
  );
}

export default function LoginScreen({ navigation, route }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const c = useConnexion(navigation, route);
  const [oubli, setOubli] = useState(false);

  return (
    <View style={[s.ecran, { backgroundColor: theme.bg }]}>
      <ScrollView
        contentContainerStyle={[s.contenu, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.haut}>
          <BoutonLecturePage avecTexte />
        </View>

        <View style={s.entete}>
          <View style={[s.logo, { backgroundColor: theme.primary }]}>
            <Ionicons name="construct" size={40} color="#ffffff" />
          </View>
          <Text style={[s.titre, { color: theme.textMain }]}>{tr('Bienvenue')}</Text>
          <Text style={[s.sousTitre, { color: theme.textMuted }]}>{tr('Entrez votre numéro et votre mot de passe')}</Text>
        </View>

        {!!c.messageSucces && <Message icone="checkmark-circle" couleur={ETAT.succes} texte={c.messageSucces} />}
        {!!c.erreur && <Message icone="alert-circle" couleur={ETAT.danger} texte={c.erreur} />}

        <FormulaireConnexion c={c} onMotDePasseOublie={() => setOubli(true)} />

        <View style={[s.pied, { borderTopColor: theme.border }]}>
          <Text style={[s.texte, { color: theme.textMuted }]}>{tr('Pas encore de compte ?')}</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Register')}
            style={[s.creer, { borderColor: theme.primary }]}
            accessibilityRole="button"
          >
            <Ionicons name="person-add" size={26} color={theme.primary} />
            <Text style={[s.creerTexte, { color: theme.primary }]}>{tr('Créer un compte')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={c.passer} style={s.passer} accessibilityRole="button">
            <Text style={[s.passerTexte, { color: theme.textMuted }]}>{tr('Regarder sans compte')}</Text>
            <Ionicons name="arrow-forward" size={20} color={theme.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {oubli && (
        <FenetreMotDePasseOublie identifiantInitial={c.identifiant.trim()} onFermer={() => setOubli(false)} onReussi={c.apresReinitialisation} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  ecran: { flex: 1 },
  contenu: { paddingHorizontal: ESPACE.xl, flexGrow: 1 },
  haut: { alignItems: 'flex-end' },
  entete: { alignItems: 'center', marginBottom: 26 },
  logo: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  titre: { fontSize: 32, fontWeight: '900' },
  sousTitre: { fontSize: TEXTE.corps, textAlign: 'center', marginTop: 6, lineHeight: 25 },
  message: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: RAYON.carte, borderWidth: 2, gap: 10, marginBottom: 18 },
  messageTexte: { fontSize: TEXTE.corps, fontWeight: '700', flex: 1, lineHeight: 24 },
  pied: { marginTop: 30, paddingTop: 24, borderTopWidth: 1, alignItems: 'center', gap: 12 },
  texte: { fontSize: TEXTE.corps },
  creer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, alignSelf: 'stretch', minHeight: 60, borderRadius: 18, borderWidth: 2 },
  creerTexte: { fontSize: 19, fontWeight: '900' },
  passer: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 48 },
  passerTexte: { fontSize: TEXTE.corps, fontWeight: '600', textDecorationLine: 'underline' },
});
