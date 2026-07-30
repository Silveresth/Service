// Constantes et petits utilitaires du dashboard prestataire — extraits de
// PrestataireDashboard.jsx pour la lisibilité.

export const COLORS = ['var(--primary-color)', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export const BADGES = [
  { level: 'Platine', min: 10, color: '#6366f1', bg: '#ede9fe', icon: 'bi-gem',         ring: 'rgba(99,102,241,0.3)' },
  { level: 'Or',      min: 5,  color: '#d97706', bg: '#fef3c7', icon: 'bi-trophy-fill', ring: 'rgba(217,119,6,0.3)' },
  { level: 'Bronze',  min: 0,  color: '#92400e', bg: '#fde8d8', icon: 'bi-award-fill',  ring: 'rgba(146,64,14,0.25)' },
];

export function getBadge(n) { return BADGES.find(b => (n || 0) >= b.min) || BADGES[2]; }
export function getPoints(stats) { return ((stats?.total_reservations || 0) * 10) + ((stats?.services_count || 0) * 5); }

export const STATUT_LABEL = {
  en_attente:          { label: 'En attente',       color: '#d97706', bg: '#fef3c7', icon: 'clock-fill' },
  en_attente_paiement: { label: 'Paiement requis',  color: '#2563eb', bg: '#dbeafe', icon: 'credit-card-fill' },
  confirmee:           { label: 'Confirmée',        color: '#059669', bg: '#d1fae5', icon: 'check-circle-fill' },
  en_cours:            { label: 'En cours',          color: '#7c3aed', bg: '#f3e8ff', icon: 'tools' },
  terminee:            { label: 'Terminée',          color: '#059669', bg: '#d1fae5', icon: 'flag-fill' },
  annulee:             { label: 'Annulée',           color: '#dc2626', bg: '#fee2e2', icon: 'x-circle-fill' },
  refusee:             { label: 'Refusée',           color: '#dc2626', bg: '#fee2e2', icon: 'slash-circle-fill' },
  en_litige:           { label: 'En litige',         color: '#b45309', bg: '#fef3c7', icon: 'exclamation-triangle-fill' },
};

export const fmt = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
