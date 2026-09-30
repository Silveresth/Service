// Saisie du code reçu pour vérifier le numéro de téléphone (état dans useCompte).
import React from 'react';
import { Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, RAYON, TEXTE } from '../../../theme/mesures';
import commun from './styles';
import { tr } from '../../../i18n';

export default function FenetreTelephone({ telephone }) {
  const { theme } = useTheme();
  const { fenetre, code, occupe } = telephone;
  return (
    <Fenetre visible={!!fenetre} titre={tr('Vérifier mon numéro')} onFermer={telephone.fermer} position="centre">
      <Text style={[s.explication, { color: theme.textMuted }]}>
        {tr('Saisissez le code à 6 chiffres envoyé par')} {fenetre?.canal === 'whatsapp' ? tr('WhatsApp') : tr('SMS')} {tr('au')}{' '}
        {fenetre?.destination}.
      </Text>
      <TextInput
        style={[s.code, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholder="••••••"
        placeholderTextColor={theme.textSub}
        keyboardType="number-pad"
        maxLength={6}
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        value={code}
        onChangeText={telephone.setCode}
        accessibilityLabel={tr('Code de vérification à 6 chiffres')}
      />
      <TouchableOpacity
        style={[commun.bouton, s.valider, { backgroundColor: theme.primary, borderColor: theme.primary }]}
        onPress={telephone.valider}
        disabled={occupe}
      >
        {occupe ? <ActivityIndicator size="small" color="#ffffff" /> : <Text style={s.validerTexte}>{tr('Valider')}</Text>}
      </TouchableOpacity>
      <TouchableOpacity onPress={telephone.envoyer} disabled={occupe} style={s.renvoyer}>
        <Text style={[commun.lien, { color: theme.primary }]}>{tr('Renvoyer le code')}</Text>
      </TouchableOpacity>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  explication: { fontSize: TEXTE.normal, marginVertical: ESPACE.s + 2 },
  code: { borderWidth: 1.5, borderRadius: RAYON.champ, height: 52, fontSize: 22, fontWeight: '800', letterSpacing: 8, textAlign: 'center' },
  valider: { marginTop: 14 },
  validerTexte: { color: '#ffffff', fontWeight: '800' },
  renvoyer: { alignItems: 'center', marginTop: ESPACE.m },
});
