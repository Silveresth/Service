// Données fixes de l'accueil client
import { ETAT, teinte } from '../../../theme/mesures';

// Guide de découverte côté client (clés de traduction, dans l'ordre de présentation)
export const ETAPES_CLIENT = [
  { cible: 'proximite', titre: 'guide.proximite.titre', texte: 'guide.proximite.texte' },
  { cible: 'trouver', titre: 'guide.trouver.titre', texte: 'guide.trouver.texte' },
  { cible: 'modules', titre: 'guide.modules.titre', texte: 'guide.modules.texte' },
  { cible: 'cloche', titre: 'guide.notifications.titre', texte: 'guide.notifications.texte' },
  { cible: 'categories', titre: 'guide.categories.titre', texte: 'guide.categories.texte' },
  { cible: 'assistant', titre: 'guide.assistant.titre', texte: 'guide.assistant.texte' },
  { cible: 'onglet.accueil', titre: 'guide.accueil.titre', texte: 'guide.accueil.texte' },
  { cible: 'onglet.explorer', titre: 'guide.explorer.titre', texte: 'guide.explorer.texte' },
  { cible: 'onglet.reservations', titre: 'guide.reservations.titre', texte: 'guide.reservations.texte' },
  { cible: 'onglet.messages', titre: 'guide.messages.titre', texte: 'guide.messages.texte' },
  { cible: 'onglet.profil', titre: 'guide.profil.titre', texte: 'guide.profil.texte' },
];

// Modules accessibles depuis l'accueil (titres : clés de traduction)
export const MODULES = [
  { route: 'DemandeDevis', icone: 'camera', titre: 'module.devis', sous: 'module.devis.sous', couleur: ETAT.bleu, fond: teinte(ETAT.bleu, 0.12) },
  // Textes à traduire par tr() (texte: true) et non par clé
  { route: 'Materiaux', icone: 'storefront', titre: 'Boutique', sous: 'Acheter et vendre près de chez vous', texte: true, couleur: '#d97706', fond: 'rgba(245,158,11,0.12)' },
  { route: 'NouvelleCourse', icone: 'bicycle', titre: 'module.courses', sous: 'module.courses.sous', couleur: ETAT.succes, fond: teinte(ETAT.succes, 0.12) },
  { route: 'Ateliers', icone: 'map', titre: 'module.ateliers', sous: 'module.ateliers.sous', couleur: '#8b5cf6', fond: 'rgba(139,92,246,0.12)' },
];
