// Constantes et utilitaires de la page de réservation — extraits de Reserver.jsx.

export const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
export const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const CRENEAUX = [
  '07:00', '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00',
  '19:00', '20:00'
];

export const fmtDate = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
export const fmtDateFr = d => d ? `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}` : '-';

export const ETAPES = [
  { key: 'calendrier', label: 'Date & Heure', icon: 'calendar3' },
  { key: 'details', label: 'Détails', icon: 'geo-alt' },
  { key: 'recap', label: 'Récapitulatif', icon: 'receipt' },
];
