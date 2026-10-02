/* Données et actions de « Ma formule » (sans affichage), pour tout compte qui vend ou livre :
   offre du serveur, formule et portefeuille du compte, paiement (portefeuille ou Mobile Money),
   recharge du portefeuille, dossier entreprise. */
import { useCallback, useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { erreurApi } from '../../../components/ui';
import { tr } from '../../../i18n';
import { NOM_PLAN } from './constantes';

export default function useAbonnement() {
  const { showToast, showConfirm } = useNotification();
  const [offre, setOffre] = useState(null); // /offres/ : formules, commission des courses, seuils
  const [etat, setEtat] = useState(null); // /formule/ : formule, portefeuille, entreprise
  const [choisi, setChoisi] = useState('pro');
  const [duree, setDuree] = useState('mois');
  const [envoi, setEnvoi] = useState(false);
  const [fenetre, setFenetre] = useState(null); // 'paiement' | 'recharge' | 'entreprise'

  const recharger = useCallback(
    () =>
      Promise.all([api.get('/offres/'), api.get('/formule/')])
        .then(([o, e]) => {
          setOffre(o.data);
          setEtat(e.data);
          return e.data;
        })
        .catch((err) => {
          showToast(erreurApi(err), 'error');
          return null;
        }),
    [showToast]
  );

  useEffect(() => {
    recharger().then((e) => {
      if (e && e.formule !== 'gratuit') setChoisi(e.formule);
    });
  }, [recharger]);

  const actuel = etat?.formule || 'gratuit';
  const solde = Number(etat?.solde || 0);
  const formule = offre?.formules.find((f) => f.code === choisi);
  // La formule Entreprise n'existe qu'au mois
  const dureeEffective = formule?.prix?.[duree] ? duree : 'mois';
  const prix = formule?.prix?.[dureeEffective] || 0;
  const entrepriseVerifiee = etat?.entreprise_statut === 'verifiee';

  const choisir = (code) => {
    setChoisi(code);
    const f = offre?.formules.find((x) => x.code === code);
    if (f?.reserve_entreprises && !entrepriseVerifiee) setFenetre('entreprise');
  };

  const payerAvecPortefeuille = async () => {
    setEnvoi(true);
    try {
      const r = await api.post('/formule/souscrire/', { formule: choisi, duree: dureeEffective });
      setEtat(r.data);
      showToast(tr('Formule {0} activée !', [tr(NOM_PLAN[choisi])]), 'success');
    } catch (err) {
      showToast(erreurApi(err), 'error');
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
      const fin = etat?.formule_expiration ? new Date(etat.formule_expiration).toLocaleDateString('fr-FR') : '';
      showToast(tr('Votre formule reste active jusqu’au {0}, puis repasse en Essentiel.', [fin]), 'info');
      return;
    }
    if (formule?.reserve_entreprises && !entrepriseVerifiee) {
      setFenetre('entreprise');
      return;
    }
    if (solde >= prix) {
      const ok = await showConfirm(
        tr('Payer {0} FCFA avec votre portefeuille ({1} FCFA) ?', [prix.toLocaleString('fr-FR'), solde.toLocaleString('fr-FR')]),
        tr('Formule {0}', [tr(NOM_PLAN[choisi])])
      );
      if (ok) payerAvecPortefeuille();
      return;
    }
    setFenetre('paiement');
  };

  /** Paiement Mobile Money de la formule choisie. Renvoie true si la demande est partie. */
  const payerMobileMoney = async (telephone, reseau) => {
    if (!telephone.trim()) {
      showToast(tr('Entrez votre numéro de téléphone.'), 'warning');
      return false;
    }
    setEnvoi(true);
    try {
      const r = await api.post('/paiement/abonnement/initier/', {
        formule: choisi, duree: dureeEffective, phone_number: telephone.trim(), network: reseau,
      });
      if (r.data?.simulation) {
        await recharger();
        showToast(tr('Formule {0} activée !', [tr(NOM_PLAN[choisi])]), 'success');
      } else {
        showToast(tr('Paiement Mobile Money initié. Validez la demande sur votre téléphone.'), 'success');
      }
      return true;
    } catch (err) {
      showToast(erreurApi(err), 'error');
      return false;
    } finally {
      setEnvoi(false);
    }
  };

  /** Recharge du portefeuille. Renvoie true si la demande est partie. */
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
      const r = await api.post('/paiement/recharge/initier/', { montant, phone_number: telephone.trim(), network: reseau });
      if (r.data?.simulation) {
        await recharger();
        showToast(tr('Votre portefeuille a été rechargé de {0} FCFA !', [montant.toLocaleString('fr-FR')]), 'success');
      } else {
        showToast(tr('Recharge initiée. Veuillez valider le paiement.'), 'success');
      }
      return true;
    } catch (err) {
      showToast(erreurApi(err), 'error');
      return false;
    } finally {
      setEnvoi(false);
    }
  };

  /** Dossier entreprise (formulaire multipart). Renvoie true s'il est envoyé. */
  const envoyerEntreprise = async (donnees) => {
    setEnvoi(true);
    try {
      const r = await api.post('/formule/entreprise/', donnees, { headers: { 'Content-Type': 'multipart/form-data' } });
      setEtat(r.data);
      showToast(tr('Dossier envoyé : un administrateur vérifie votre entreprise.'), 'success');
      return true;
    } catch (err) {
      showToast(erreurApi(err), 'error');
      return false;
    } finally {
      setEnvoi(false);
    }
  };

  let libelleAction = tr('Payer {0} FCFA par Mobile Money', [prix.toLocaleString('fr-FR')]);
  if (choisi === actuel) libelleAction = tr('Formule actuelle');
  else if (choisi === 'gratuit') libelleAction = tr('Formule gratuite');
  else if (formule?.reserve_entreprises && !entrepriseVerifiee) libelleAction = tr('Vérifier mon entreprise');
  else if (solde >= prix) libelleAction = tr('Payer avec mon portefeuille ({0} F)', [prix.toLocaleString('fr-FR')]);

  const mobileMoneyPossible = choisi !== 'gratuit' && choisi !== actuel && solde >= prix &&
    !(formule?.reserve_entreprises && !entrepriseVerifiee);

  return {
    chargement: !offre || !etat, offre, etat, actuel, solde, choisi, choisir, formule,
    duree: dureeEffective, setDuree, prix, envoi, fenetre, setFenetre,
    souscrire, libelleAction, mobileMoneyPossible, payerMobileMoney, rechargerSolde, envoyerEntreprise,
  };
}
