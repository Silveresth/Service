// Constantes du dashboard admin — extraites de AdminDashboard.jsx pour la lisibilité.

export const COLORS = ['var(--primary-color)', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'];

export const MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

export const QUICK_LINKS = [
  { to: '/admin/all-comptes',       icon: 'people-fill',      label: 'Comptes',       desc: 'Gérer les utilisateurs',    color: 'var(--primary-color)', bg: 'var(--primary-light)' },
  { to: '/admin/all-services',     icon: 'briefcase-fill',   label: 'Services',      desc: 'Tous les services',         color: '#10b981', bg: '#d1fae5' },
  { to: '/admin/all-reservations', icon: 'calendar-check',   label: 'Réservations',  desc: 'Historique complet',        color: '#f59e0b', bg: '#fef3c7' },
  { to: '/admin/all-paiements',    icon: 'credit-card-fill', label: 'Paiements',     desc: 'Toutes les transactions',   color: '#8b5cf6', bg: '#ede9fe' },
  { to: '/admin/all-evaluations',  icon: 'star-fill',        label: 'Évaluations',   desc: 'Avis et notes clients',     color: '#ec4899', bg: '#fce7f3' },
  { to: '/admin/all-categories',   icon: 'tags-fill',        label: 'Catégories',    desc: 'Types de services',         color: '#6366f1', bg: '#e0e7ff' },
  { to: '/admin/all-ateliers',     icon: 'geo-alt-fill',     label: 'Ateliers',      desc: 'Localisations',             color: '#14b8a6', bg: '#ccfbf1' },
  { to: '/admin/all-signalements', icon: 'exclamation-octagon-fill', label: 'Signalements', desc: 'Signalements clients',    color: '#ef4444', bg: '#fee2e2' },
  { to: '/admin/all-kyc',          icon: 'patch-check-fill',  label: 'Dossiers KYC',  desc: 'Vérification prestataires', color: '#0ea5e9', bg: '#f0f9ff' },
  { to: '/admin/all-litiges',      icon: 'shield-exclamation', label: 'Litiges',       desc: 'Arbitrage & remboursements', color: '#dc2626', bg: '#fef2f2' },
  { to: '/admin/retraits',         icon: 'cash-stack',          label: 'Retraits',      desc: 'Demandes de retrait',        color: '#10b981', bg: '#d1fae5' },
];
