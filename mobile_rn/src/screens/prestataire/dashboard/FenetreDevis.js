/* Fixer le prix final d'une réservation (les remarques partent dans la discussion). */
import React, { useEffect, useState } from 'react';
import { Text, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT } from '../../../theme/mesures';
import { getClientName } from '../../../utils/reservation';
import commun from './styles';
import { tr } from '../../../i18n';

export default function FenetreDevis({ reservation, onFermer, onEnvoyer }) {
  const { theme } = useTheme();
  const { showToast } = useNotification();
  const [prix, setPrix] = useState('');
  const [remarques, setRemarques] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (!reservation) return;
    setPrix(Number(reservation.montant) > 0 ? String(reservation.montant) : '');
    setRemarques('');
  }, [reservation?.id]);

  const envoyer = async () => {
    const montant = Number(String(prix).replace(/\s/g, ''));
    if (!Number.isInteger(montant) || montant < 100 || montant > 2000000) {
      showToast(tr('Tarif invalide : nombre entier entre 100 et 2 000 000 FCFA.'), 'warning');
      return;
    }
    setEnvoi(true);
    const ok = await onEnvoyer(reservation, montant, remarques);
    setEnvoi(false);
    if (ok) onFermer();
  };

  const champ = [commun.champ, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }];
  return (
    <Fenetre visible={!!reservation} titre={tr('Proposer un devis')} onFermer={onFermer} position="centre">
      <Text style={[commun.texteSecondaire, { color: theme.textMuted, marginBottom: ESPACE.m + 2 }]}>
        {tr('Pour')} {reservation ? getClientName(reservation) : ''} — {reservation?.service?.nom || tr('service')}
      </Text>
      <Text style={[commun.libelleChamp, { color: theme.textMain }]}>{tr('Tarif (FCFA) *')}</Text>
      <TextInput style={champ} placeholder={tr('Ex: 15000')} placeholderTextColor={theme.textSub} keyboardType="numeric" value={prix} onChangeText={setPrix} />
      <Text style={[commun.libelleChamp, { color: theme.textMain, marginTop: ESPACE.m }]}>{tr('Remarques (optionnel)')}</Text>
      <TextInput
        style={[commun.zoneTexte, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.textMain }]}
        placeholder={tr('Main d\'œuvre, matériaux inclus…')}
        placeholderTextColor={theme.textSub}
        multiline
        value={remarques}
        onChangeText={setRemarques}
      />
      <TouchableOpacity style={[commun.boutonValider, { backgroundColor: ETAT.succes }]} onPress={envoyer} disabled={envoi} accessibilityRole="button">
        {envoi ? <ActivityIndicator color="#ffffff" /> : <Text style={commun.boutonValiderTexte}>{tr('Envoyer le devis')}</Text>}
      </TouchableOpacity>
    </Fenetre>
  );
}
