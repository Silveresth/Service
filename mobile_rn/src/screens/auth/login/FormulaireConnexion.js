// Carte de connexion : identifiant, mot de passe, empreinte digitale, Google. c = useConnexion.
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
      <Ionicons name={icone} size={18} color={theme.textSub} style={s.champIcone} />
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
          <Ionicons name={c.bioCapacite.icone} size={24} color={theme.primary} />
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
  return (
    <View style={[s.carte, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={s.groupe}>
        <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Identifiant / Téléphone / Email')}</Text>
        <Champ
          icone="person-outline"
          placeholder={t('connexion.identifiant')}
          value={c.identifiant}
          onChangeText={(v) => {
            c.setIdentifiant(v);
            c.setErreur('');
          }}
          autoCapitalize="none"
        />
      </View>

      <View style={[s.groupe, s.espace14]}>
        <View style={s.ligneLibelle}>
          <Text style={[s.libelle, { color: theme.textMain }]}>{tr('Mot de passe')}</Text>
          <TouchableOpacity onPress={onMotDePasseOublie}>
            <Text style={[s.oublie, { color: theme.primary }]}>{t('connexion.oublie')}</Text>
          </TouchableOpacity>
        </View>
        <Champ
          icone="lock-closed-outline"
          placeholder={t('connexion.mot_de_passe')}
          value={c.motDePasse}
          onChangeText={(v) => {
            c.setMotDePasse(v);
            c.setErreur('');
          }}
          secureTextEntry={!visible}
          droite={
            <TouchableOpacity onPress={() => setVisible(!visible)} style={s.oeil}>
              <Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={18} color={theme.textSub} />
            </TouchableOpacity>
          }
        />
      </View>

      <TouchableOpacity style={[s.valider, { backgroundColor: theme.primary }]} onPress={c.connecter} disabled={c.chargement} activeOpacity={0.85}>
        {c.chargement ? <ActivityIndicator color="#ffffff" /> : <Text style={s.validerTexte}>{t('connexion.se_connecter')}</Text>}
      </TouchableOpacity>

      <BoutonBiometrie c={c} />

      <View style={s.separateur}>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
        <Text style={[s.ou, { color: theme.textSub }]}>{tr('OU')}</Text>
        <View style={[s.trait, { backgroundColor: theme.border }]} />
      </View>

      <TouchableOpacity
        style={[s.google, { backgroundColor: theme.surface, borderColor: theme.border }]}
        onPress={c.connecterGoogle}
        disabled={c.chargementGoogle}
        activeOpacity={0.8}
      >
        {c.chargementGoogle ? (
          <ActivityIndicator size="small" color={theme.primary} />
        ) : (
          <>
            <Ionicons name="logo-google" size={18} color="#ea4335" style={s.googleIcone} />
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
  carte: { borderRadius: 22, borderWidth: 1, padding: ESPACE.xl },
  groupe: { gap: 6 },
  espace14: { marginTop: 14 },
  ligneLibelle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  libelle: { fontSize: TEXTE.normal, fontWeight: '700' },
  oublie: { fontSize: TEXTE.secondaire, fontWeight: '700' },
  champ: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: ESPACE.m, height: 48 },
  champIcone: { marginRight: ESPACE.s },
  saisie: { flex: 1, fontSize: 14 },
  oeil: { padding: 6 },
  valider: { height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  validerTexte: { color: '#ffffff', fontSize: TEXTE.corps, fontWeight: '800' },
  bio: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ESPACE.m,
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: 14,
    marginTop: ESPACE.m,
    paddingHorizontal: ESPACE.l,
  },
  bioTitre: { fontWeight: '800', fontSize: 14 },
  petit: { fontSize: TEXTE.secondaire },
  separateur: { flexDirection: 'row', alignItems: 'center', marginVertical: 18, gap: ESPACE.s + 2 },
  trait: { flex: 1, height: 1 },
  ou: { fontSize: TEXTE.petit, fontWeight: '800' },
  google: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 48, borderRadius: 14, borderWidth: 1 },
  googleIcone: { marginRight: ESPACE.s },
  googleTexte: { fontSize: 14, fontWeight: '700' },
  apple: { height: 48, marginTop: ESPACE.s + 2 },
  attenue: { opacity: 0.6 },
});
