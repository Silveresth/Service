/* Suppression définitive du compte (exigence Google Play et App Store) : explication de ce qui
   est effacé ou conservé, confirmation simple, puis suppression directe.
   Le serveur refuse tant qu'il reste une activité en cours ou un solde (message affiché tel quel). */
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Fenetre from '../../../components/Fenetre';
import { Bouton, erreurApi } from '../../../components/ui';
import { useTheme } from '../../../context/ThemeContext';
import { useNotification } from '../../../context/NotificationContext';
import { ESPACE, ETAT, RAYON, TEXTE, teinte } from '../../../theme/mesures';
import api from '../../../api/axios';
import { tr } from '../../../i18n';

const POINTS = [
  'Vos informations personnelles, photos et documents d\u2019identité sont effacés.',
  'Vos services, votre boutique et votre espace livreur sont fermés.',
  'L\u2019historique des réservations et des paiements est conservé de façon anonyme (obligation légale).',
  'Cette action est définitive : le compte ne pourra pas être récupéré.',
];

export default function FenetreSuppression({ visible, onFermer, onSupprime }) {
  const { theme } = useTheme();
  const { showToast, showConfirm } = useNotification();
  const [envoi, setEnvoi] = useState(false);

  const supprimer = async () => {
    const ok = await showConfirm(
      tr('Voulez-vous vraiment supprimer définitivement votre compte ? Cette action est irréversible.'),
      tr('Supprimer')
    );
    if (!ok) return;
    setEnvoi(true);
    try {
      await api.post('/comptes/supprimer-mon-compte-direct/');
      showToast(tr('Votre compte a été supprimé.'), 'success');
      onSupprime();
    } catch (err) {
      showToast(erreurApi(err), 'error');
    } finally {
      setEnvoi(false);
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
      <Bouton titre={tr('Supprimer définitivement')} icone="trash-outline" variante="danger" chargement={envoi} onPress={supprimer} />
    </Fenetre>
  );
}

const s = StyleSheet.create({
  encadre: { borderRadius: RAYON.champ, padding: ESPACE.m, gap: ESPACE.xs, marginBottom: ESPACE.m },
  point: { fontSize: TEXTE.normal, lineHeight: 20 },
  aide: { fontSize: TEXTE.secondaire, marginBottom: ESPACE.m, lineHeight: 18 },
});
