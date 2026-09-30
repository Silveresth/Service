// Formules d'abonnement prestataire (prix : doivent rester alignés sur le serveur)
import { ETAT } from '../../../theme/mesures';

export const PLAN_COST = { pro: 5000, prestige: 15000 };

/** couleur : null = couleur principale du thème. */
export const FORMULES = [
  {
    id: 'gratuit',
    titre: 'Formule Standard',
    sous: 'Idéal pour démarrer',
    prix: '0 FCFA',
    couleur: null,
    avantagesDiscrets: true,
    avantages: ['Jusqu\'à 3 réservations reçues par jour', 'Commission plateforme de 10 %'],
  },
  {
    id: 'pro',
    titre: 'Formule PRO',
    sous: 'Multipliez vos interventions',
    prix: '5 000 F / mois',
    couleur: ETAT.succes,
    badge: 'populaire',
    avantages: [
      'Jusqu\'à 10 réservations reçues par jour',
      'Commission réduite à 3 %',
      'Badge vert PRO sur le profil',
      'Classement prioritaire dans les recherches',
    ],
  },
  {
    id: 'prestige',
    titre: 'Formule PRESTIGE',
    sous: 'Visibilité maximale garantie',
    prix: '15 000 F / mois',
    couleur: ETAT.attention,
    badge: 'elite',
    avantages: [
      'Réservations illimitées',
      '0 % de commission',
      'Badge doré PRESTIGE certifié',
      'Toujours proposé en premier dans « Trouver vite »',
    ],
  },
];

export const NOM_PLAN = { prestige: 'Prestige', pro: 'Pro', gratuit: 'Standard' };

export const RESEAUX = [
  { id: 'TMONEY', label: 'T-Money' },
  { id: 'FLOOZ', label: 'Moov Flooz' },
];
