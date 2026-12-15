/* Mesures communes de l'interface : un seul endroit pour les espacements, arrondis
   et tailles de texte (au lieu de chiffres tapés écran par écran). Les couleurs,
   elles, viennent du thème (context/ThemeContext). */

export const ESPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 };

export const RAYON = { petit: 8, moyen: 10, champ: 12, carte: 16, grand: 20, fenetre: 24 };

export const TEXTE = { mini: 10, petit: 11, secondaire: 12, normal: 13, corps: 15, titre: 17, grand: 28 };

// Couleurs d'état (identiques quel que soit le thème)
export const ETAT = {
  succes: '#388e3c',
  info: '#3b82f6',
  ciel: '#0284c7',
  attention: '#f59e0b',
  danger: '#ef4444',
  violet: '#a855f7',
  bleu: '#0284c7',
};

/** Couleur translucide : teinte('#10b981', 0.12) → fond léger de la même couleur. */
export const teinte = (hex, opacite) => `${hex}${Math.round(opacite * 255).toString(16).padStart(2, '0')}`;
