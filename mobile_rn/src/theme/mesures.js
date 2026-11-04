/* Mesures communes de l'interface : un seul endroit pour les espacements, arrondis
   et tailles de texte (au lieu de chiffres tapés écran par écran). Les couleurs,
   elles, viennent du thème (context/ThemeContext).

   Interface « facile pour tous » (personnes âgées, personnes qui lisent peu) :
   aucun texte sous 14 px, texte courant à 17-18 px, zones à toucher de 48 px minimum
   et boutons principaux de 60 px de haut. */

export const ESPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 };

export const RAYON = { petit: 8, moyen: 10, champ: 14, carte: 18, grand: 22, fenetre: 26 };

export const TEXTE = { mini: 14, petit: 14, secondaire: 15, normal: 16, corps: 18, titre: 22, grand: 30 };

// Tailles minimales des éléments à toucher
export const TOUCHE = { min: 48, bouton: 60, icone: 28 };

// Couleurs d'état (identiques quel que soit le thème)
export const ETAT = {
  succes: '#059669',
  info: '#3b82f6',
  ciel: '#0284c7',
  attention: '#f59e0b',
  danger: '#ef4444',
  violet: '#a855f7',
  bleu: '#0284c7',
};

/** Couleur translucide : teinte('#10b981', 0.12) → fond léger de la même couleur. */
export const teinte = (hex, opacite) => `${hex}${Math.round(opacite * 255).toString(16).padStart(2, '0')}`;
