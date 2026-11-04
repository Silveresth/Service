// Données fixes du tableau de bord prestataire
import { ETAT } from '../../../theme/mesures';

// Guide de découverte côté prestataire
export const ETAPES_PRESTATAIRE = [
  { cible: 'cloche', titre: 'guide.notifications.titre', texte: 'guide.notifications.texte' },
  { cible: 'onglet.dashboard', titre: 'guide.dashboard.titre', texte: 'guide.dashboard.texte' },
  { cible: 'onglet.mes_services', titre: 'guide.mes_services.titre', texte: 'guide.mes_services.texte' },
  { cible: 'onglet.reservations', titre: 'guide.reservations.titre', texte: 'guide.reservations.texte' },
  { cible: 'onglet.messages', titre: 'guide.messages.titre', texte: 'guide.messages.texte' },
  { cible: 'assistant', titre: 'guide.assistant.titre', texte: 'guide.assistant.texte' },
  { cible: 'onglet.profil', titre: 'guide.profil.titre', texte: 'guide.profil.texte' },
];

// Niveau affiché dans les statistiques (selon le nombre de services)
const BADGES = [
  { level: 'Platine', min: 10, color: '#6366f1', icon: 'diamond' },
  { level: 'Or', min: 5, color: '#d97706', icon: 'trophy' },
  { level: 'Bronze', min: 0, color: '#92400e', icon: 'medal' },
];
export const badgeNiveau = (n) => BADGES.find((b) => (n || 0) >= b.min) || BADGES[2];

export const STATUT_ACTIVITE = [
  { id: 'disponible', label: 'Disponible', color: ETAT.succes, icone: 'checkmark-circle' },
  { id: 'occupe', label: 'Occupé', color: ETAT.attention, icone: 'time' },
  { id: 'hors_ligne', label: 'Absent', color: '#64748b', icone: 'moon' },
];

export const VERIFICATION = {
  verifie: { label: 'Profil Vérifié ✓', color: ETAT.succes, icon: 'shield-checkmark' },
  en_cours: { label: 'Vérification en cours…', color: ETAT.attention, icon: 'hourglass' },
  rejete: { label: 'Dossier rejeté', color: ETAT.danger, icon: 'close-circle' },
  non_verifie: { label: 'Identité non vérifiée', color: ETAT.danger, icon: 'alert-circle' },
};

export const dateCourte = (d) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

/** Fichier choisi (image-picker) → pièce jointe d'un FormData. */
export const pieceJointe = (asset, nomParDefaut) => ({
  uri: asset.uri,
  name: asset.fileName || `${nomParDefaut}_${Date.now()}.jpg`,
  type: asset.mimeType || 'image/jpeg',
});
