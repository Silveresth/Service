/* Données et actions de l'abonnement prestataire (sans affichage) : plan actuel, solde,
   activation (gratuite, réactivation, solde) ou paiement Mobile Money, recharge du solde. */
import { useCallback, useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { tr } from '../../../i18n';
import { PLAN_COST } from './constantes';

export default function useAbonnement() {
  const { showToast, showConfirm } = useNotification();
  // Le plan, le solde et les abonnements déjà payés viennent de /prestataires/stats/
  const [profil, setProfil] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [choisi, setChoisi] = useState('pro'); // 'gratuit' | 'pro' | 'prestige'
  const [envoi, setEnvoi] = useState(false);
  const [paiementOuvert, setPaiementOuvert] = useState(false);

  const recharger = useCallback(
    () =>
      api
        .get('/prestataires/stats/')
        .then((res) => {
          setProfil(res.data);
          return res.data;
        })
        .catch(() => null)
        .finally(() => setChargement(false)),
    []
  );

  useEffect(() => {
    recharger().then((p) => {
      if (p?.type_abonnement === 'prestige') setChoisi('prestige');
    });
  }, [recharger]);

  const actuel = profil?.type_abonnement || 'gratuit';
  const solde = Number(profil?.solde || 0);

  // Plan déjà payé et encore valide → réactivation sans frais
  const reactivationGratuite = (plan) => {
    if (plan === 'gratuit') return false;
    const exp = profil?.abonnements_payes?.[plan];
    return !!exp && new Date(exp) > new Date();
  };

  // Gratuit, réactivation gratuite ou paiement par le solde
  const activerSansMobileMoney = async (plan) => {
    setEnvoi(true);
    try {
      await api.post('/prestataires/souscrire_abonnement/', { plan });
      await recharger();
      let message = tr('Abonnement {0} activé avec succès !', [plan.toUpperCase()]);
      if (plan === 'gratuit') message = tr('Repassé sur la formule Gratuite.');
      else if (reactivationGratuite(plan)) message = tr('Abonnement {0} réactivé sans frais !', [plan.toUpperCase()]);
      showToast(message, 'success');
    } catch (err) {
      showToast(err.response?.data?.error || tr('Erreur de communication avec le serveur.'), 'error');
    } finally {
      setEnvoi(false);
    }
  };

  const souscrire = async () => {
    if (choisi === actuel) {
      showToast(tr('Cette formule est déjà active.'), 'info');
      return;
    }
    if (choisi === 'gratuit') {
      const ok = await showConfirm(
        tr('Repasser en Gratuit ? Vous pourrez réactiver sans frais votre formule payante tant qu’elle reste valide.'),
        tr('Formule Gratuite')
      );
      if (ok) activerSansMobileMoney('gratuit');
      return;
    }
    if (reactivationGratuite(choisi)) {
      activerSansMobileMoney(choisi);
      return;
    }
    if (solde >= PLAN_COST[choisi]) {
      const ok = await showConfirm(
        tr('Payer {0} FCFA avec votre solde ({1} FCFA) ?', [PLAN_COST[choisi].toLocaleString('fr-FR'), solde.toLocaleString('fr-FR')]),
        tr('Activer {0}', [choisi.toUpperCase()])
      );
      if (ok) activerSansMobileMoney(choisi);
      return;
    }
    setPaiementOuvert(true);
  };

  /** Paiement Mobile Money de la formule choisie. Renvoie true si la demande est partie. */
  const payerMobileMoney = async (telephone, reseau) => {
    if (!telephone.trim()) {
      showToast(tr('Entrez votre numéro de téléphone.'), 'warning');
      return false;
    }
    setEnvoi(true);
    try {
      const res = await api.post('/paiement/abonnement/initier/', { plan: choisi, phone_number: telephone.trim(), network: reseau });
      if (res.data?.already_paid || res.data?.type_abonnement) {
        await recharger();
        showToast(res.data.message || tr('Abonnement {0} activé !', [choisi.toUpperCase()]), 'success');
      } else {
        showToast(tr('Paiement Mobile Money initié. Validez la demande sur votre téléphone.'), 'success');
      }
      return true;
    } catch (err) {
      showToast(err.response?.data?.error || tr('Erreur de paiement.'), 'error');
      return false;
    } finally {
      setEnvoi(false);
    }
  };

  /** Recharge du solde. Renvoie true si la demande est partie. */
  const rechargerSolde = async (saisie, telephone, reseau) => {
    const montant = parseInt(saisie, 10);
    if (!montant || montant <= 0) {
      showToast(tr('Entrez un montant valide.'), 'warning');
      return false;
    }
    if (!telephone.trim()) {
      showToast(tr('Entrez votre numéro.'), 'warning');
      return false;
    }
    setEnvoi(true);
    try {
      const res = await api.post('/paiement/recharge/initier/', { montant, phone_number: telephone.trim(), network: reseau });
      if (res.data?.simulation) {
        await recharger();
        showToast(tr('Votre compte a été rechargé de {0} FCFA !', [montant.toLocaleString('fr-FR')]), 'success');
      } else {
        showToast(tr('Recharge initiée. Veuillez valider le paiement.'), 'success');
      }
      return true;
    } catch (err) {
      showToast(err.response?.data?.error || tr('Erreur.'), 'error');
      return false;
    } finally {
      setEnvoi(false);
    }
  };

  // Libellé du bouton principal selon la formule choisie
  let libelleAction = tr('Activer avec T-Money / Flooz');
  if (choisi === actuel) libelleAction = tr('Formule actuelle');
  else if (choisi === 'gratuit') libelleAction = tr('Repasser en Gratuit');
  else if (reactivationGratuite(choisi)) libelleAction = tr('Réactiver sans frais');
  else if (solde >= PLAN_COST[choisi]) libelleAction = tr('Payer avec mon solde ({0} F)', [PLAN_COST[choisi].toLocaleString('fr-FR')]);

  // Paiement direct Mobile Money proposé même quand le solde suffit
  const mobileMoneyPossible = ['pro', 'prestige'].includes(choisi) && choisi !== actuel && !reactivationGratuite(choisi) && solde >= PLAN_COST[choisi];

  return {
    profil, chargement, actuel, solde, choisi, setChoisi, envoi,
    reactivationGratuite, souscrire, libelleAction, mobileMoneyPossible,
    paiementOuvert, setPaiementOuvert, payerMobileMoney, rechargerSolde,
  };
}
