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

// 3 questions (problème, lieu, moment) puis la vérification avant envoi
export const NB_ETAPES = 4;

// Titres en forme de question, avec leur pictogramme (lisibles sans lire)
export const ETAPES = [
  { titre: 'Quel est le problème ?', icone: 'construct' },
  { titre: 'Où ?', icone: 'location' },
  { titre: 'Quand ?', icone: 'time' },
  { titre: 'Vérifiez et envoyez', icone: 'checkmark-done' },
];

// Moments de la journée proposés pour un rendez-vous
export const CRENEAUX = [
  { heure: '08:00', libelle: 'Matin', icone: 'sunny-outline' },
  { heure: '12:00', libelle: 'Midi', icone: 'sunny' },
  { heure: '15:00', libelle: 'Après-midi', icone: 'partly-sunny' },
  { heure: '18:00', libelle: 'Soir', icone: 'moon' },
];

// Espèces en premier et par défaut : le plus simple pour tout le monde
export const MOYENS_PAIEMENT = [
  { id: 'Cash', label: 'Espèces', sous: 'Je paie l’artisan en main propre', icone: 'cash' },
  { id: 'TMoney', label: 'T-Money', sous: 'Paiement par téléphone', icone: 'phone-portrait' },
  { id: 'Flooz', label: 'Moov Flooz', sous: 'Paiement par téléphone', icone: 'phone-portrait' },
];

export const MAX_PHOTOS = 5;

// Centre de carte initial (Lomé)
export const CENTRE_LOME = { lat: 6.1256, lng: 1.2254 };
