/* Demande de retrait du solde, confirmée par un code à 6 chiffres (double authentification). */
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import api from '../../../api/axios';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT, teinte } from '../../../theme/mesures';
import { apiError, fmtMontant, numeroMobileMoney, MESSAGE_NUMERO_INVALIDE } from '../../../utils/reservation';
import { unSeul } from '../../../utils/unSeul';
import commun from './styles';
import { tr } from '../../../i18n';

const METHODES = [
  { id: 'flooz', label: 'Flooz' },
  { id: 'tmoney', label: 'T-Money / Mix' },
];
const CANAUX = { whatsapp: 'WhatsApp', sms: 'SMS' };

export default function FenetreRetrait({ visible, solde, onFermer, onEffectue }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [montantSaisi, setMontantSaisi] = useState('');
  const [methode, setMethode] = useState('flooz');
  const [numero, setNumero] = useState('');
  const [envoiCode, setEnvoiCode] = useState(null); // { canal, destination } une fois le code envoyé
  const [code, setCode] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const fermer = () => {
    setEnvoiCode(null);
    setCode('');
    onFermer();
  };

  // unSeul : un double appui n'envoie pas deux codes ni deux demandes de retrait
  const valider = () => unSeul('retrait', async () => {
    const montant = parseFloat(String(montantSaisi).replace(',', '.'));
    if (!montant || montant <= 0 || !Number.isInteger(montant)) return showToast(tr('Montant invalide (nombre entier de FCFA).'), 'warning');
    if (montant < 100) return showToast(tr('Le montant minimum de retrait est de 100 FCFA.'), 'warning');
    if (montant > solde) return showToast(tr('Solde insuffisant.'), 'warning');
    const numeroPaiement = numeroMobileMoney(numero);
    if (!numeroPaiement) return showToast(tr(MESSAGE_NUMERO_INVALIDE), 'warning');
    setEnvoi(true);
    try {
      // Étape 1 : envoi du code de confirmation
      if (!envoiCode) {
        const res = await api.post('/comptes/envoyer-code/', { objet: 'retrait' });
        setEnvoiCode(res.data);
        setCode('');
        return;
      }
      if (!/^\d{6}$/.test(code.trim())) return showToast(tr('Saisissez le code à 6 chiffres reçu.'), 'warning');
      // Étape 2 : retrait confirmé par le code
      await api.post('/retraits/', { montant, methode, numero_paiement: numeroPaiement, code: code.trim() });
      showToast(tr('Demande de retrait envoyée !'), 'success');
      setMontantSaisi('');
      setNumero('');
      fermer();
      onEffectue();
    } catch (e) {
      showToast(apiError(e, tr('Erreur lors du retrait.')), 'error');
    } finally {
      setEnvoi(false);
    }
  });

  const champ = [commun.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }];
  return (
    <Fenetre visible={visible} titre={tr('Demander un retrait')} onFermer={fermer} position="centre">
      <Text style={[s.solde, { color: theme.textMuted }]}>
        {tr('Solde actuel :')} <Text style={s.soldeMontant}>{fmtMontant(solde)}</Text>
      </Text>
      <Text style={[commun.libelleChamp, { color: theme.textMain }]}>{tr('Montant (FCFA) *')}</Text>
      <TextInput style={champ} placeholder={tr('Ex: 5000')} placeholderTextColor={theme.textSub} keyboardType="numeric" value={montantSaisi} onChangeText={setMontantSaisi} />

      <Text style={[commun.libelleChamp, s.espace, { color: theme.textMain }]}>{tr('Méthode *')}</Text>
      <View style={s.methodes}>
        {METHODES.map((m) => {
          const actif = methode === m.id;
          return (
            <TouchableOpacity
              key={m.id}
              style={[commun.choix, { backgroundColor: actif ? teinte(ETAT.bleu, 0.1) : theme.surface, borderColor: actif ? theme.primary : theme.border }]}
              onPress={() => setMethode(m.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: actif }}
            >
              <Text style={[s.methodeTexte, { color: actif ? theme.primary : theme.textMain }]}>{tr(m.label)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[commun.libelleChamp, s.espace, { color: theme.textMain }]}>{tr('Numéro de paiement *')}</Text>
      <TextInput style={champ} placeholder={tr('Ex: 97430290')} placeholderTextColor={theme.textSub} keyboardType="phone-pad" value={numero} onChangeText={setNumero} editable={!envoiCode} />

      {!!envoiCode && (
        <>
          <Text style={[commun.libelleChamp, s.espace, { color: theme.textMain }]}>{tr('Code de confirmation *')}</Text>
          <Text style={[commun.texteSecondaire, s.aide, { color: theme.textMuted }]}>
            {tr('Code à 6 chiffres envoyé par')} {CANAUX[envoiCode.canal] || tr('email')} {tr('au')} {envoiCode.destination}.
          </Text>
          <TextInput
            style={[...champ, s.code]}
            placeholder="••••••"
            placeholderTextColor={theme.textSub}
            keyboardType="number-pad"
            maxLength={6}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            value={code}
            onChangeText={setCode}
            accessibilityLabel={tr('Code de confirmation à 6 chiffres')}
          />
        </>
      )}
      <TouchableOpacity style={[commun.boutonValider, { backgroundColor: ETAT.info }]} onPress={valider} disabled={envoi} accessibilityRole="button">
        {envoi ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={commun.boutonValiderTexte}>{envoiCode ? tr('Confirmer le retrait') : tr('Recevoir le code de confirmation')}</Text>
        )}
      </TouchableOpacity>
    </Fenetre>
  );
}

const s = StyleSheet.create({
  solde: { fontSize: 13, marginBottom: ESPACE.m + 2 },
  soldeMontant: { color: ETAT.succes, fontWeight: '800' },
  espace: { marginTop: ESPACE.m },
  methodes: { flexDirection: 'row', gap: ESPACE.s + 2 },
  methodeTexte: { fontWeight: '800' },
  aide: { marginBottom: 6 },
  code: { letterSpacing: 6, textAlign: 'center' },
});
