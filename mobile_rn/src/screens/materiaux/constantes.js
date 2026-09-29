// Valeurs partagées par les écrans Matériaux et Courses (identiques au serveur : commerce/models.py)
export const CATEGORIES_PRODUIT = [
  { valeur: 'ciment', label: 'Ciment', icone: 'cube-outline' },
  { valeur: 'fer', label: 'Fer', icone: 'barbell-outline' },
  { valeur: 'plomberie', label: 'Plomberie', icone: 'water-outline' },
  { valeur: 'electricite', label: 'Électricité', icone: 'flash-outline' },
  { valeur: 'peinture', label: 'Peinture', icone: 'color-palette-outline' },
  { valeur: 'bois', label: 'Bois', icone: 'leaf-outline' },
  { valeur: 'carrelage', label: 'Carrelage', icone: 'grid-outline' },
  { valeur: 'outillage', label: 'Outillage', icone: 'hammer-outline' },
  { valeur: 'quincaillerie', label: 'Quincaillerie', icone: 'construct-outline' },
  { valeur: 'autre', label: 'Autre', icone: 'ellipsis-horizontal' },
];

export const UNITES = [
  { valeur: 'piece', label: 'pièce' },
  { valeur: 'sac', label: 'sac' },
  { valeur: 'metre', label: 'mètre' },
  { valeur: 'kg', label: 'kg' },
  { valeur: 'litre', label: 'litre' },
  { valeur: 'lot', label: 'lot' },
  { valeur: 'rouleau', label: 'rouleau' },
  { valeur: 'm2', label: 'm²' },
];

// [texte, couleur du badge]
export const STATUTS_COMMANDE = {
  en_attente: ['En attente de la boutique', 'orange'],
  confirmee: ['Confirmée', 'bleu'],
  prete: ['Prête à retirer', 'vert'],
  en_livraison: ['En livraison', 'bleu'],
  terminee: ['Terminée', 'gris'],
  refusee: ['Refusée', 'rouge'],
  annulee: ['Annulée', 'gris'],
};

export const STATUTS_COURSE = {
  en_attente: ['Recherche d’un livreur', 'orange'],
  acceptee: ['Livreur en route', 'bleu'],
  recuperee: ['Objet récupéré', 'bleu'],
  livree: ['Livrée', 'vert'],
  annulee: ['Annulée', 'gris'],
};

export const VEHICULES = [
  { valeur: 'moto', label: 'Moto (zémidjan)', icone: 'bicycle' },
  { valeur: 'tricycle', label: 'Tricycle', icone: 'car-sport-outline' },
  { valeur: 'voiture', label: 'Voiture', icone: 'car-outline' },
];
