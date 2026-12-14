/* Boutons d'action d'une réservation (mêmes règles que le serveur), sur la carte
   (compacts) comme dans les détails. */
import React from 'react';
import { Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { ESPACE, ETAT, RAYON, TEXTE } from '../../../theme/mesures';
import { getClientName, getPrestataireName, isCash } from '../../../utils/reservation';
import { APPEL_STATUTS, destinationAtelier, destinationClient } from './constantes';
import commun from './styles';
import { tr } from '../../../i18n';
import { useAppuiUnique } from '../../../utils/unSeul';

function BoutonAction({ compact, fond, danger, icone, couleur = '#ffffff', couleurIcone, texte, onPress, chargement, accessibilityLabel }) {
  const appui = useAppuiUnique(onPress);
  return (
    <TouchableOpacity
      style={[s.bouton, compact && s.boutonCompact, danger ? commun.danger : { backgroundColor: fond }]}
      onPress={appui}
      disabled={chargement}
      accessibilityLabel={accessibilityLabel}
    >
      {chargement ? (
        <ActivityIndicator size="small" color={couleur} />
      ) : (
        <>
          {!!icone && <Ionicons name={icone} size={24} color={couleurIcone || couleur} />}
          <Text style={[s.texte, compact && s.texteCompact, { color: couleur }]}>{texte}</Text>
        </>
      )}
    </TouchableOpacity>
  );
}

/**
 * resa : actions du hook useReservations ; ouvrir(type, item) affiche la fenêtre
 * paiement, litige ou prix ; onGps(destination) ; onFermerDetails() ferme les détails.
 */
export default function ActionsReservation({ item, compact, resa, navigation, ouvrir, onGps, onFermerDetails }) {
  const { theme } = useTheme();
  const { isClient, actionLoading } = resa;
  const enCours = (k) => actionLoading === `${k}-${item.id}`;
  const closed = ['terminee', 'annulee', 'refusee'].includes(item.statut);
  const cash = isCash(item.moyen_paiement);
  const priceSet = item.prix_fixe || Number(item.montant) > 0;
  const canCancel = isClient
    ? ['en_attente', 'en_attente_paiement', 'confirmee'].includes(item.statut)
    : ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut);
  const canComplete = isClient
    ? ['confirmee', 'en_cours'].includes(item.statut) && priceSet && !cash
    : cash && priceSet && ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut);
  const chatVisible =
    (item.confirmation || ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut)) && item.statut !== 'terminee';  const allerA = (destination) => {
    onFermerDetails();
    onGps(destination);
  };

  return (
    <>
      {chatVisible && (
        <BoutonAction
          compact={compact}
          fond={theme.surface}
          icone="chatbubbles"
          couleurIcone={ETAT.ciel}
          couleur={theme.textMain}
          texte={tr('Message')}
          onPress={() => navigation.navigate('Chat', { reservationId: item.id })}
        />
      )}

      {APPEL_STATUTS.includes(item.statut) && (
        <BoutonAction
          compact={compact}
          fond={theme.surface}
          icone="call"
          couleurIcone={ETAT.succes}
          couleur={theme.textMain}
          texte={tr('Appeler')}
          accessibilityLabel={tr('Appel audio dans l\'application')}
          onPress={() => {
            onFermerDetails();
            navigation.navigate('Call', {
              reservationId: item.id,
              correspondant: isClient ? getPrestataireName(item) : getClientName(item),
            });
          }}
        />
      )}

      {isClient && item.client_se_deplace && !closed && (
        <BoutonAction compact={compact} fond={ETAT.bleu} icone="compass" texte={tr('S\'y rendre')} onPress={() => allerA(destinationAtelier(item))} />
      )}

      {!isClient && !item.client_se_deplace && item.latitude && item.longitude && !closed && (
        <BoutonAction compact={compact} fond={ETAT.bleu} icone="compass" texte={tr('S\'y rendre (GPS)')} onPress={() => allerA(destinationClient(item))} />
      )}

      {isClient && item.statut === 'en_attente_paiement' && !cash && item.prix_fixe && (
        <BoutonAction compact={compact} fond={theme.primary} icone="card" texte={tr('Payer')} onPress={() => ouvrir('paiement', item)} />
      )}

      {!isClient && item.statut === 'en_attente' && (
        <>
          <BoutonAction compact={compact} fond={ETAT.succes} texte={tr('Confirmer')} chargement={enCours('confirm')} onPress={() => resa.confirmer(item)} />
          <BoutonAction compact={compact} danger couleur={ETAT.danger} texte={tr('Refuser')} chargement={enCours('refuse')} onPress={() => resa.refuser(item)} />
        </>
      )}

      {canCancel && (
        <BoutonAction
          compact={compact}
          danger
          icone="close-circle-outline"
          couleur={ETAT.danger}
          texte={tr('Annuler')}
          chargement={enCours('cancel')}
          onPress={() => resa.annuler(item)}
        />
      )}

      {!isClient && item.confirmation && !item.prix_fixe && ['en_attente_paiement', 'confirmee', 'en_cours'].includes(item.statut) && (
        <BoutonAction compact={compact} fond={ETAT.succes} icone="pricetag" texte={tr('Fixer le prix')} onPress={() => ouvrir('prix', item)} />
      )}

      {canComplete && (
        <BoutonAction
          compact={compact}
          fond={ETAT.succes}
          icone="flag"
          texte={item.client_se_deplace ? tr('Intervenu') : tr('Terminer')}
          chargement={enCours('complete')}
          onPress={() => resa.terminer(item)}
        />
      )}

      {isClient && ['confirmee', 'en_cours'].includes(item.statut) && (
        <BoutonAction
          compact={compact}
          danger
          icone="warning"
          couleur={ETAT.danger}
          texte={tr('Litige')}
          onPress={() => {
            onFermerDetails();
            ouvrir('litige', item);
          }}
        />
      )}

      {isClient && item.statut === 'terminee' && !item.evaluation_id && (
        <BoutonAction
          compact={compact}
          fond={ETAT.attention}
          icone="star"
          texte={tr('Évaluer')}
          onPress={() => {
            onFermerDetails();
            navigation.navigate('Evaluer', { reservationId: item.id, serviceId: item.service?.id });
          }}
        />
      )}
    </>
  );
}

const s = StyleSheet.create({
  bouton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: ESPACE.s + 2,
    minHeight: 54,
    borderRadius: RAYON.champ,
    flexGrow: 1,
    minWidth: '45%',
  },
  // Sur les cartes de la liste : mêmes grands boutons (facile à toucher), juste moins de marge
  boutonCompact: { paddingHorizontal: ESPACE.s + 2 },
  texte: { fontSize: TEXTE.corps, fontWeight: '800' },
  texteCompact: { fontSize: TEXTE.normal },
});
