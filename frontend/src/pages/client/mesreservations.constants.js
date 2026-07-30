// Constantes et utilitaires de la page "Mes réservations" — extraits de MesReservations.jsx.

export const STATUT = {
  en_attente:          { label:'En attente',  color:'#d97706', bg:'#fef3c7', border:'#fde68a', icon:'clock-fill' },
  en_attente_paiement: { label:'Paiement requis', color:'#2563eb', bg:'#dbeafe', border:'#bfdbfe', icon:'credit-card-fill' },
  confirmee:           { label:'Confirmée',   color:'#059669', bg:'#d1fae5', border:'#a7f3d0', icon:'check-circle-fill' },
  en_cours:            { label:'En cours',    color:'#7c3aed', bg:'#f3e8ff', border:'#e9d5ff', icon:'tools' },
  terminee:            { label:'Terminée',    color:'#059669', bg:'#d1fae5', border:'#a7f3d0', icon:'flag-fill' },
  annulee:             { label:'Annulée',     color:'#dc2626', bg:'#fee2e2', border:'#fecaca', icon:'x-circle-fill' },
  refusee:             { label:'Refusée',     color:'#dc2626', bg:'#fee2e2', border:'#fecaca', icon:'slash-circle-fill' },
  en_litige:           { label:'En litige',   color:'#b45309', bg:'#fef3c7', border:'#fde68a', icon:'exclamation-triangle-fill' },
};

export const TABS = [
  { key:'toutes',              label:'Toutes',     icon:'list-ul' },
  { key:'en_attente',          label:'En attente', icon:'clock' },
  { key:'en_attente_paiement', label:'À payer',    icon:'credit-card-fill' },
  { key:'confirmee',           label:'Confirmées', icon:'check-circle' },
  { key:'terminee',            label:'Terminées',  icon:'flag' },
  { key:'annulee',             label:'Annulées',   icon:'x-circle' },
  { key:'favoris',             label:'Favoris',    icon:'heart-fill' },
];

export const fmt = d => d ? new Date(d).toLocaleString('fr-FR',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}) : '—';
