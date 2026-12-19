// Données fixes de l'accueil client
// Guide de découverte côté client (clés de traduction, dans l'ordre de présentation)
export const ETAPES_CLIENT = [
  { cible: 'trouver', titre: 'guide.trouver.titre', texte: 'guide.trouver.texte' },
  { cible: 'modules', titre: 'guide.modules.titre', texte: 'guide.modules.texte' },
  { cible: 'proximite', titre: 'guide.proximite.titre', texte: 'guide.proximite.texte' },
  { cible: 'cloche', titre: 'guide.notifications.titre', texte: 'guide.notifications.texte' },
  { cible: 'categories', titre: 'guide.categories.titre', texte: 'guide.categories.texte' },
  { cible: 'assistant', titre: 'guide.assistant.titre', texte: 'guide.assistant.texte' },
  { cible: 'onglet.accueil', titre: 'guide.accueil.titre', texte: 'guide.accueil.texte' },
  { cible: 'onglet.explorer', titre: 'guide.explorer.titre', texte: 'guide.explorer.texte' },
  { cible: 'onglet.reservations', titre: 'guide.reservations.titre', texte: 'guide.reservations.texte' },
  { cible: 'onglet.messages', titre: 'guide.messages.titre', texte: 'guide.messages.texte' },
  { cible: 'onglet.profil', titre: 'guide.profil.titre', texte: 'guide.profil.texte' },
];

// Modules accessibles depuis l'accueil (titre traduit par tr)
export const MODULES = [
  { route: 'DemandeDevis', icone: 'document-text', titre: 'Devis' },
  { route: 'Materiaux', icone: 'storefront', titre: 'Boutique' },
  { route: 'NouvelleCourse', icone: 'bicycle', titre: 'Livreur' },
  { route: 'Ateliers', icone: 'map', titre: 'Ateliers' },
];
