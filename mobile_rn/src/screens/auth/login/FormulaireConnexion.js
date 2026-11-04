// Formulaire de connexion : empreinte digitale, numéro de téléphone (ou identifiant),
// mot de passe, Google / Apple. c = useConnexion.
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useTheme } from '../../../context/ThemeContext';
import { useLangue, tr } from '../../../i18n';
import { ESPACE, TEXTE } from '../../../theme/mesures';

function Champ({ icone, droite, ...props }) {
  const { theme } = useTheme();
  return (
    <View style={[s.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}>
      <Ionicons name={icone} size={26} color={theme.primary} style={s.champIcone} />
      <TextInput style={[s.saisie, { color: theme.textMain }]} placeholderTextColor={theme.textSub} {...props} />
      {droite}
    </View>
  );
}

function BoutonBiometrie({ c }) {
  const { theme } = useTheme();
  if (!c.bioCompte || !c.bioCapacite?.disponible) return null;
  return (
    <TouchableOpacity
      style={[s.bio, { borderColor: theme.primary, backgroundColor: theme.surface }]}
      onPress={c.connecterBiometrie}
      disabled={c.bioChargement}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={tr('Se connecter avec l\'{0}', [tr(c.bioCapacite.libelle)])}
    >
      {c.bioChargement ? (
        <ActivityIndicator color={theme.primary} />
      ) : (
        <>
          <Ionicons name={c.bioCapacite.icone} size={36} color={theme.primary} />
          <View>
            <Text style={[s.bioTitre, { color: theme.textMain }]}>
              {tr('Continuer en tant que')} {tr(c.bioCompte.nom)}
            </Text>
            <Text style={[s.petit, { color: theme.textSub }]}>
              {tr('Avec votre')} {tr(c.bioCapacite.libelle)}
            </Text>
          </View>
        </>
      )}
    </TouchableOpacity>
  );
}

export default function FormulaireConnexion({ c, onMotDePasseOublie }) {
  const { theme } = useTheme();
  const { t } = useLangue();
  const [visible, setVisible] = useState(false);
  // Par défaut on se connecte avec son numéro ; les anciens comptes gardent leur identifiant
  const [parIdentifiant, setParIdentifiant] = useState(false);
  return (
    <View style={s.formulaire}>
      {/* Empreinte digitale d'abord : aucune saisie */}
      <BoutonBiometrie c={c} />

      <View style={s.groupe}>
        <Text style={[s.libelle, { color: theme.textMain }]}>{parIdentifiant ? tr('Nom d’utilisateur') : tr('Votre numéro de téléphone')}</Text>
        <Champ
          icone={parIdentifiant ? 'person' : 'call'}
          placeholder={parIdentifiant ? tr('Ex : koffimensah') : tr('Ex : 90 00 00 00')}
          value={c.identifiant}
          onChangeText={(v) => {
            c.setIdentifiant(v);
            c.setErreur('');
          }}
          keyboardType={parIdentifiant ? 'default' : 'phone-pad'}
          autoCapitalize="none"
          autoComplete={parIdentifiant ? 'username' : 'tel'}
        />
        <TouchableOpacity onPress={() => setParIdentifiant(!parIdentifiant)} style={s.lien} accessibilityRole="button">
          <Text style={[s.lienTexte, { color: theme.textMuted }]}>
            {parIdentifiant ? tr('Utiliser mon numéro de téléphone') : tr('J’ai un nom d’utilisateur')}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={s.groupe}>
        <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Mot de passe')}</Text>
        <Champ
          icone="lock-closed"
          placeholder={t('connexion.mot_de_passe')}
          value={c.motDePasse}
          onChangeText={(v) => {
            c.setMotDePasse(v);
            c.setErreur('');
          }}
          secureTextEntry={!visible}
          autoComplete="current-password"
          droite={
            <TouchableOpacity
              onPress={() => setVisible(!visible)}
              style={s.oeil}
              accessibilityRole="button"
              accessibilityLabel={visible ? tr('Cacher le mot de passe') : tr('Voir le mot de passe')}
            >
              <Ionicons name={visible ? 'eye-off' : 'eye'} size={28} color={theme.textMuted} />
            </TouchableOpacity>
          }
        />
      </View>

      <TouchableOpacity
        style={[s.valider, { backgroundColor: theme.primary }]}
        onPress={c.connecter}
        disabled={c.chargement}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        {c.chargement ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <Ionicons name="log-in" size={28} color="#ffffff" />
            <Text style={s.validerTexte}>{tr('Entrer')}</Text>
          </>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={onMotDePasseOublie} style={s.oublieBouton} accessibilityRole="button">
        <Ionicons name="help-circle" size={24} color={theme.primary} />
        <Text style={[s.oublie, { color: theme.primary }]}>{t('connexion.oublie')}</Text>
      </TouchableOpacity>

      <View style={s.separateur}>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
        <Text style={[s.ou, { color: theme.textMuted }]}>{tr('OU')}</Text>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
      </View>

      <TouchableOpacity
        style={[s.google, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={c.connecterGoogle}
        disabled={c.chargementGoogle}
        activeOpacity={0.8}
        accessibilityRole="button"
      >
        {c.chargementGoogle ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <>
            <Ionicons name="logo-google" size={24} color="#ea4335" style={s.googleIcone} />
            <Text style={[s.googleTexte, { color: theme.textMain }]}>{t('connexion.google')}</Text>
          </>
        )}
      </TouchableOpacity>

      {/* iOS : bouton officiel « Se connecter avec Apple » (règle 4.8 de l'App Store) */}
      {c.apple && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={theme.statusBarStyle === 'light' ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={14}
          style={[s.apple, c.chargementApple && s.attenue]}
          onPress={c.chargementApple ? () => {} : c.connecterApple}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  formulaire: { gap: 18 },
  groupe: { gap: 8 },
  libelle: { fontSize: TEXTE.corps, fontWeight: '800' },
  lien: { alignSelf: 'flex-start', paddingVertical: 6 },
  lienTexte: { fontSize: TEXTE.normal, fontWeight: '600', textDecorationLine: 'underline' },
  champ: { flexDirection: 'row', alignItems: 'center', borderWidth: 2, borderRadius: 16, paddingHorizontal: ESPACE.m + 2, minHeight: 62 },
  champIcone: { marginRight: ESPACE.m },
  saisie: { flex: 1, fontSize: 20, paddingVertical: 12 },
  oeil: { padding: 8 },
  valider: { flexDirection: 'row', gap: 10, minHeight: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  validerTexte: { color: '#ffffff', fontSize: 21, fontWeight: '900' },
  oublieBouton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48 },
  oublie: { fontSize: TEXTE.corps, fontWeight: '800' },
  bio: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACE.m,
    minHeight: 72,
    borderWidth: 2,
    borderRadius: 18,
    paddingHorizontal: ESPACE.l,
  },
  bioTitre: { fontWeight: '800', fontSize: TEXTE.corps },
  petit: { fontSize: TEXTE.normal },
  separateur: { flexDirection: 'row', alignItems: 'center', gap: ESPACE.s + 2 },
  trait: { flex: 1, height: 1 },
  ou: { fontSize: TEXTE.normal, fontWeight: '800' },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 58, borderRadius: 16, borderWidth: 1.5 },
  googleIcone: { marginRight: ESPACE.s + 2 },
  googleTexte: { fontSize: TEXTE.corps, fontWeight: '700' },
  apple: { height: 58 },
  attenue: { opacity: 0.6 },
});
