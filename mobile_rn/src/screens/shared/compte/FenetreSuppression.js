/* Suppression définitive du compte (exigence Google Play et App Store) : explication de ce qui
   est effacé ou conservé, code de confirmation reçu par WhatsApp, SMS ou email, puis suppression.
   Le serveur refuse tant qu'il reste une activité en cours ou un solde (message affiché tel quel). */
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import { Bouton, Champ, erreurApi } from '../../../components/ui';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import api from '../../../api/axios';
import { tr } from '../../../i18n';

const POINTS = [
  'Vos informations personnelles, photos et documents d’identité sont effacés.',
  'Vos services, votre boutique et votre espace livreur sont fermés.',
  'L’historique des réservations et des paiements est conservé de façon anonyme (obligation légale).',
  'Cette action est définitive : le compte ne pourra pas être récupéré.',
];

export default function FenetreSuppression({ visible, onFermer, onSupprime }) {
  const { theme } = useTheme();
  const { showToast, showConfirm } = useNotification();
  const [envoi, setEnvoi] = useState(null); // 'code' | 'suppression'
  const [destination, setDestination] = useState('');
  const [code, setCode] = useState('');

  const demanderCode = async () => {
    setEnvoi('code');
    try {
      const r = await api.post('/comptes/envoyer-code/', { objet: 'suppression' });
      setDestination(r.data?.destination || '');
      showToast(tr('Code envoyé.'), 'success');
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(null);
    }
  };

  const supprimer = async () => {
    if (code.trim().length !== 6) {
      showToast(tr('Entrez le code à 6 chiffres reçu.'), 'warning');
      return;
    }
    if (!(await showConfirm(tr('Supprimer définitivement votre compte ?'), tr('Supprimer')))) return;
    setEnvoi('suppression');
    try {
      await api.post('/comptes/supprimer-mon-compte/', { code: code.trim() });
      showToast(tr('Votre compte a été supprimé.'), 'success');
      onSupprime();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(null);
    }
  };

  return (
    <Fenetre visible={visible} titre={tr('Supprimer mon compte')} couleur={ETAT.danger} onFermer={onFermer}>
      <View style={[s.encadre, { backgroundColor: teinte(ETAT.danger, 0.08) }]}>
        {POINTS.map((p) => (
          <Text key={p} style={[s.point, { color: theme.textMain }]}>
            • {tr(p)}
          </Text>
        ))}
      </View>
      <Text style={[s.aide, { color: theme.textMuted }]}>
        {tr('Avant de supprimer : terminez vos réservations, commandes et courses en cours, et videz votre portefeuille.')}
      </Text>
      {!destination ? (
        <Bouton titre={tr('Recevoir un code de confirmation')} icone="key-outline" variante="clair" chargement={envoi === 'code'} onPress={demanderCode} />
      ) : (
        <View style={s.pile}>
          <Text style={[s.aide, { color: theme.textMuted }]}>{tr('Code envoyé à {0}', [destination])}</Text>
          <Champ label={tr('Code de confirmation')} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} placeholder="123456" />
          <Bouton titre={tr('Supprimer définitivement')} icone="trash-outline" variante="danger" chargement={envoi === 'suppression'} onPress={supprimer} />
        </View>
      )}
    </Fenetre>
  );
}

const s = StyleSheet.create({
  encadre: { borderRadius: RAYON.champ, padding: ESPACE.m, gap: ESPACE.xs, marginBottom: ESPACE.m },
  point: { fontSize: TEXTE.normal, lineHeight: 20 },
  aide: { fontSize: TEXTE.secondaire, marginBottom: ESPACE.m, lineHeight: 18 },
  pile: { gap: ESPACE.s },
});
