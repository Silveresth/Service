// Valeurs partagées par les écrans Boutique et Courses (alignées sur le serveur : commerce/models.py)

// Les catégories (rayons) sont libres et viennent du serveur (/commerce/produits/categories/).
// Icône des anciennes catégories ; les autres ont une icône générique.
const ICONES_CATEGORIE = {
  ciment: 'cube-outline', fer: 'barbell-outline', plomberie: 'water-outline', electricite: 'flash-outline',
  peinture: 'color-palette-outline', bois: 'leaf-outline', carrelage: 'grid-outline', outillage: 'hammer-outline',
  quincaillerie: 'construct-outline', autre: 'ellipsis-horizontal',
};

/** Catégories du serveur ({ valeur, label, nombre }) → options de puces. */
export const optionsCategories = (liste) =>
  (liste || []).map((c) => ({ valeur: c.valeur, label: c.label, icone: ICONES_CATEGORIE[c.valeur] || 'pricetag-outline' }));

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
