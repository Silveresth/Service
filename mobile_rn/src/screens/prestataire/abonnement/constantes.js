// Formules des comptes qui vendent (artisan, boutique) : prix, limites et commissions viennent
// du serveur (/offres/, service/offres.py) ; ici seulement leur présentation.
import { ETAT } from '../../../theme/mesures';
import { tr } from '../../../i18n';

export const NOM_PLAN = { gratuit: 'Essentiel', pro: 'Pro', entreprise: 'Entreprise' };

const PRESENTATION = {
  gratuit: { couleur: null, avantagesDiscrets: true },
  pro: { couleur: ETAT.succes, badge: 'populaire' },
  entreprise: { couleur: '#7c3aed', badge: 'entreprise' },
};

export const DUREES = [
  { valeur: 'mois', label: 'Au mois' },
  { valeur: 'semaine', label: 'À la semaine' },
];

const milliers = (n) => Number(n).toLocaleString('fr-FR');
const limite = (n, unite, illimite) => (n === null || n === undefined ? tr(illimite) : tr(unite, [n]));

/** Prix affiché : « 3 000 F / mois · 1 000 F / semaine » (ou « 0 FCFA »). */
export function libellePrix(prix) {
  const morceaux = [];
  if (prix?.mois) morceaux.push(tr('{0} F / mois', [milliers(prix.mois)]));
  if (prix?.semaine) morceaux.push(tr('{0} F / semaine', [milliers(prix.semaine)]));
  return morceaux.length ? morceaux.join(' · ') : tr('0 FCFA');
}

/** Formule du serveur → carte (components/CarteFormule). */
export function carteFormule(f) {
  const avantages = [
    tr('Commission de {0} % sur vos prestations', [f.commission_services]),
    tr('Commission de {0} % sur vos ventes en boutique', [f.commission_boutique]),
    limite(f.max_services, '{0} services publiés', 'Services illimités'),
    limite(f.max_produits, '{0} produits en boutique', 'Produits illimités'),
    limite(f.max_offres_devis, '{0} offres de devis par mois', 'Offres de devis illimitées'),
  ];
  if (f.gros_travaux) avantages.push(tr('Accès aux demandes de gros travaux'));
  if (f.badge) avantages.push(tr('Badge {0} et meilleur classement à qualité égale', [f.badge]));
  if (f.reserve_entreprises) avantages.push(tr('Réservée aux sociétés vérifiées (RCCM et NIF)'));
  return {
    id: f.code,
    titre: tr('Formule {0}', [tr(f.nom)]),
    sous: tr(f.accroche),
    prix: libellePrix(f.prix),
    avantages,
    ...PRESENTATION[f.code],
  };
}

export const RESEAUX = [
  { id: 'TMONEY', label: 'T-Money' },
  { id: 'FLOOZ', label: 'Moov Flooz' },
];
