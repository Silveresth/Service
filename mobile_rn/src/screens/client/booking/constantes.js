// Données fixes de l'assistant de réservation

const PROBLEMS_BY_CATEGORY = {
  plomberie: ['Fuite d\'eau', 'Robinet cassé', 'WC bouché', 'Chauffe-eau HS', 'Canalisation bouchée', 'Tuyau éclaté', 'Pression d\'eau faible'],
  electricite: ['Prise morte', 'Coupure partielle', 'Disjoncteur sauté', 'Court-circuit', 'Éclairage défaillant', 'Tableau électrique HS', 'Câblage à refaire'],
  carrelage: ['Carrelage cassé', 'Pose de carrelage sol', 'Pose faïence murale', 'Rénovation salle de bain', 'Jointoiement', 'Carrelage extérieur'],
  peinture: ['Peinture intérieure', 'Peinture extérieure', 'Fissures à reboucher', 'Enduit de lissage', 'Décoration murale', 'Refaire un plafond'],
  menuiserie: ['Porte qui coince', 'Serrure à changer', 'Placard à installer', 'Fenêtre à réparer', 'Parquet abîmé', 'Pose de cuisine'],
  climatisation: ['Clim ne refroidit plus', 'Fuite gaz frigorigène', 'Nettoyage filtre', 'Installation climatiseur', 'Bruit anormal'],
  default: ['Dépannage d\'urgence', 'Installation neuve', 'Remplacement de pièce', 'Diagnostic & Devis', 'Travaux de rénovation', 'Entretien régulier'],
};

export function getProblemsForCategory(catName) {
  if (!catName) return PROBLEMS_BY_CATEGORY.default;
  const name = catName.toLowerCase();
  for (const [k, v] of Object.entries(PROBLEMS_BY_CATEGORY)) {
    if (name.includes(k)) return v;
  }
  return PROBLEMS_BY_CATEGORY.default;
}

export const NB_ETAPES = 5;

export const TITRES_ETAPES = [
  '1. Type & Date d’intervention',
  '2. Détails du problème',
  '3. Localisation & Adresse',
  '4. Photos & Médias du problème',
  '5. Mode de paiement & Validation',
];

export const MOYENS_PAIEMENT = [
  { id: 'TMoney', label: 'T-Money (Mixte / Mobile)', icone: 'phone-portrait' },
  { id: 'Flooz', label: 'Moov Flooz', icone: 'phone-portrait' },
  { id: 'Cash', label: 'Espèces (paiement en main propre)', icone: 'cash' },
];

export const MAX_PHOTOS = 5;

// Centre de carte initial (Lomé)
export const CENTRE_LOME = { lat: 6.1256, lng: 1.2254 };
