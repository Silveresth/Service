// Données fixes de l'écran Compte
import { ETAT } from '../../../theme/mesures';

// Accès aux modules Devis, Boutique et Courses depuis le profil
const MA_BOUTIQUE = { route: 'MaBoutique', icone: 'storefront', titre: 'Ma boutique', sous: 'Publier mes produits, recevoir des commandes', couleur: '#d97706', fond: 'rgba(245, 158, 11, 0.15)' };
const LIVREUR = { route: 'EspaceLivreur', icone: 'bicycle', titre: 'Espace livreur', sous: 'Faire des courses avec ma moto', couleur: ETAT.succes };
// Formule et portefeuille du compte : pour vendre (services, boutique) ou livrer
const FORMULE = { route: 'MonAbonnement', icone: 'wallet', titre: 'Ma formule et mon portefeuille', sous: 'Commissions, recharge, Pro et Entreprise', couleur: '#7c3aed' };

export const ACTIVITES_CLIENT = [
  { route: 'MesDevis', icone: 'camera', titre: 'Mes devis', sous: 'Les prix reçus pour mes photos', couleur: ETAT.bleu },
  { route: 'Commandes', icone: 'receipt', titre: 'Mes commandes', sous: 'Suivi et codes de retrait', couleur: '#8b5cf6' },
  { route: 'MesCourses', icone: 'navigate', titre: 'Mes courses', sous: 'Objets récupérés par un zémidjan', couleur: ETAT.succes },
  MA_BOUTIQUE,
  LIVREUR,
  FORMULE,
];

export const ACTIVITES_PRESTATAIRE = [
  { route: 'DevisArtisan', icone: 'pricetags', titre: 'Demandes de devis', sous: 'Proposer mon prix aux clients proches', couleur: ETAT.bleu },
  { route: 'Materiaux', icone: 'storefront', titre: 'Boutique', sous: 'Produits des boutiques proches', couleur: '#d97706', fond: 'rgba(245, 158, 11, 0.15)' },
  { route: 'Commandes', icone: 'receipt', titre: 'Mes commandes', sous: 'Suivi et codes de retrait', couleur: '#8b5cf6' },
  { route: 'NouvelleCourse', icone: 'navigate', titre: 'Faire récupérer une pièce', sous: 'Un zémidjan va chez le fournisseur', couleur: ETAT.succes },
  MA_BOUTIQUE,
  LIVREUR,
  FORMULE,
];

// Champs modifiables des informations personnelles
export const CHAMPS_PROFIL = [
  { cle: 'first_name', label: 'Prénom' },
  { cle: 'last_name', label: 'Nom' },
  { cle: 'email', label: 'Email', keyboardType: 'email-address', autoCapitalize: 'none' },
  { cle: 'telephone', label: 'Téléphone', keyboardType: 'phone-pad' },
  { cle: 'adresse', label: 'Adresse / Quartier', position: true },
];

export const formulaireDepuis = (user) =>
  Object.fromEntries(CHAMPS_PROFIL.map((c) => [c.cle, user?.[c.cle] || '']));
