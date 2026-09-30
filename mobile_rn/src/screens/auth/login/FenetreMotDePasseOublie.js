/* Mot de passe oublié, en deux étapes : envoi d'un code (WhatsApp / SMS si le numéro
   est vérifié, sinon email), puis code + nouveau mot de passe. Montée à l'ouverture. */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Fenetre from '../../../components/Fenetre';
import api from '../../../api/axios';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { tr } from '../../../i18n';

function Bouton({ texte, chargement, onPress }) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity style={[s.bouton, { backgroundColor: theme.primary }]} onPress={onPress} disabled={chargement}>
      {chargement ? <ActivityIndicator color="#ffffff" /> : <Text style={s.boutonTexte}>{texte}</Text>}
    </TouchableOpacity>
  );
}

/** onReussi(identifiant) : mot de passe changé. */
export default function FenetreMotDePasseOublie({ identifiantInitial, onFermer, onReussi }) {
  const { theme } = useTheme();
  const [identifiant, setIdentifiant] = useState(identifiantInitial);
  const [codeEnvoye, setCodeEnvoye] = useState(false);
  const [code, setCode] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState('');
  const couleursChamp = { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain };

  // Étape 1 : envoi d'un code
  const envoyerCode = async () => {
    if (!identifiant.trim()) {
      setErreur(tr('Entrez votre email, votre numéro ou votre nom d’utilisateur.'));
      return;
    }
    setErreur('');
    setChargement(true);
    try {
      await api.post('/auth/reset-code/', { identifiant: identifiant.trim() });
      setCode('');
      setMotDePasse('');
      setCodeEnvoye(true);
    } catch (err) {
      setErreur(err.response?.data?.error || tr('Erreur. Veuillez réessayer.'));
    } finally {
      setChargement(false);
    }
  };

  // Étape 2 : code + nouveau mot de passe
  const confirmer = async () => {
    if (!/^\d{6}$/.test(code.trim())) {
      setErreur(tr('Saisissez le code à 6 chiffres reçu.'));
      return;
    }
    if (motDePasse.length < 8 || /^\d+$/.test(motDePasse)) {
      setErreur(tr('Mot de passe : 8 caractères minimum, pas uniquement des chiffres.'));
      return;
    }
    setErreur('');
    setChargement(true);
    try {
      await api.post('/auth/reset-code/confirmer/', { identifiant: identifiant.trim(), code: code.trim(), password: motDePasse });
      onReussi(identifiant.trim());
      onFermer();
    } catch (err) {
      setErreur(err.response?.data?.error || tr('Code invalide ou expiré.'));
      setChargement(false);
    }
  };

  return (
    <Fenetre visible titre={tr('Mot de passe oublié')} onFermer={onFermer} position="centre">
      {codeEnvoye ? (
        <View>
          <View style={s.envoye}>
            <Ionicons name="logo-whatsapp" size={40} color="#25D366" />
            <Text style={[s.texte, s.texteCentre, { color: theme.textMuted }]}>
              {tr('Si un compte correspond, un code à 6 chiffres vient d’être envoyé par WhatsApp (ou SMS / email si votre numéro n’est pas encore vérifié).')}
            </Text>
          </View>
          <TextInput
            style={[s.champ, s.code, couleursChamp]}
            placeholder="••••••"
            placeholderTextColor={theme.textSub}
            keyboardType="number-pad"
            maxLength={6}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            value={code}
            onChangeText={setCode}
            accessibilityLabel={tr('Code à 6 chiffres')}
          />
          <TextInput
            style={[s.champ, s.espaceHaut, couleursChamp]}
            placeholder={tr('Nouveau mot de passe (8 caractères min.)')}
            placeholderTextColor={theme.textSub}
            secureTextEntry
            autoCapitalize="none"
            textContentType="newPassword"
            autoComplete="new-password"
            value={motDePasse}
            onChangeText={setMotDePasse}
          />
          {!!erreur && <Text style={s.erreur}>{tr(erreur)}</Text>}
          <Bouton texte={tr('Changer mon mot de passe')} chargement={chargement} onPress={confirmer} />
          <TouchableOpacity onPress={envoyerCode} disabled={chargement} style={s.renvoyer}>
            <Text style={[s.lien, { color: theme.primary }]}>{tr('Renvoyer un code')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          <Text style={[s.texte, s.espaceBas, { color: theme.textMuted }]}>
            {tr('Entrez votre email, votre numéro de téléphone ou votre nom d’utilisateur. Vous recevrez un code de réinitialisation sur WhatsApp.')}
          </Text>
          <TextInput
            style={[s.champ, couleursChamp]}
            placeholder={tr('Email, téléphone ou nom d’utilisateur')}
            placeholderTextColor={theme.textSub}
            autoCapitalize="none"
            autoCorrect={false}
            value={identifiant}
            onChangeText={setIdentifiant}
          />
          {!!erreur && <Text style={s.erreur}>{tr(erreur)}</Text>}
          <Bouton texte={tr('Recevoir le code')} chargement={chargement} onPress={envoyerCode} />
        </View>
      )}
    </Fenetre>
  );
}

const s = StyleSheet.create({
  envoye: { alignItems: 'center', marginBottom: ESPACE.m },
  texte: { fontSize: TEXTE.normal },
  texteCentre: { textAlign: 'center', marginTop: ESPACE.s },
  espaceBas: { marginBottom: 14 },
  espaceHaut: { marginTop: ESPACE.s + 2 },
  champ: { borderWidth: 1.5, borderRadius: RAYON.champ, paddingHorizontal: 14, height: 46, fontSize: 14 },
  code: { textAlign: 'center', letterSpacing: 8, fontSize: 20, fontWeight: '800' },
  erreur: { color: ETAT.danger, fontSize: TEXTE.secondaire, marginTop: 6 },
  bouton: { height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: ESPACE.l },
  boutonTexte: { color: '#ffffff', fontSize: TEXTE.corps, fontWeight: '800' },
  renvoyer: { alignItems: 'center', marginTop: ESPACE.m },
  lien: { fontWeight: '700', fontSize: TEXTE.normal },
});
