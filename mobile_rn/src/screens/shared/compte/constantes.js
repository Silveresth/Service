// Données fixes de l'écran Compte
import { ETAT } from '../../../theme/mesures';

// Accès aux modules Devis, Boutique et Courses depuis le profil
const MA_BOUTIQUE = { route: 'MaBoutique', icone: 'storefront', titre: 'Ma boutique', sous: 'Vendre mes produits', couleur: '#d97706', fond: 'rgba(245, 158, 11, 0.15)' };
const LIVREUR = { route: 'EspaceLivreur', icone: 'bicycle', titre: 'Je fais des livraisons', sous: 'Avec ma moto', couleur: '#047857' };
// Formule et portefeuille du compte : pour vendre (services, boutique) ou livrer
const FORMULE = { route: 'MonAbonnement', icone: 'wallet', titre: 'Mon argent et ma formule', sous: 'Recharger, voir ce que je paie', couleur: '#7c3aed' };

export const ACTIVITES_CLIENT = [
  { route: 'MesDevis', icone: 'camera', titre: 'Mes prix sur photo', sous: 'Les prix reçus pour mes photos', couleur: ETAT.bleu },
  { route: 'Commandes', icone: 'receipt', titre: 'Mes achats', sous: 'Ce que j’ai acheté en boutique', couleur: '#8b5cf6' },
  { route: 'MesCourses', icone: 'navigate', titre: 'Mes livraisons', sous: 'Objets apportés par un zémidjan', couleur: '#047857' },
  MA_BOUTIQUE,
  LIVREUR,
  FORMULE,
];

export const ACTIVITES_PRESTATAIRE = [
  { route: 'DevisArtisan', icone: 'pricetags', titre: 'Donner mon prix', sous: 'Des clients proches demandent un prix', couleur: ETAT.bleu },
  { route: 'Materiaux', icone: 'storefront', titre: 'Boutique', sous: 'Produits des boutiques proches', couleur: '#d97706', fond: 'rgba(245, 158, 11, 0.15)' },
  { route: 'Commandes', icone: 'receipt', titre: 'Mes achats', sous: 'Ce que j’ai acheté en boutique', couleur: '#8b5cf6' },
  { route: 'NouvelleCourse', icone: 'navigate', titre: 'Faire apporter une pièce', sous: 'Un zémidjan va la chercher', couleur: '#047857' },
  MA_BOUTIQUE,
  LIVREUR,
  FORMULE,
];

// Champs modifiables des informations personnelles
export const CHAMPS_PROFIL = [
  { cle: 'first_name', label: 'Prénom' },
  { cle: 'last_name', label: 'Nom' },
  { cle: 'email', label: 'Email (facultatif)', keyboardType: 'email-address', autoCapitalize: 'none' },
  { cle: 'telephone', label: 'Téléphone', keyboardType: 'phone-pad' },
  { cle: 'adresse', label: 'Adresse / Quartier', position: true },
];

export const formulaireDepuis = (user) =>
  Object.fromEntries(CHAMPS_PROFIL.map((c) => [c.cle, user?.[c.cle] || '']));
