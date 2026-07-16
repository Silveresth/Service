// Constantes de la page Services — extraites de Services.jsx pour la lisibilité.

export const PRIX_TRANCHES = [
  { id: 'all',        label: 'Tous les prix' },
  { id: '0-5000',    label: '< 5 000 F' },
  { id: '5000-20000', label: '5k – 20k' },
  { id: '20000-50000',label: '20k – 50k' },
  { id: '50000+',    label: '> 50 000 F' },
];

export const TRIS = [
  { id: 'pertinence', label: '✦ Pertinence' },
  { id: 'prix_asc',   label: '↑ Prix croissant' },
  { id: 'prix_desc',  label: '↓ Prix décroissant' },
  { id: 'nom_asc',    label: 'A–Z Nom' },
  { id: 'note_desc',  label: '★ Mieux notés' },
];

export const GRADIENTS = [
  'linear-gradient(135deg, #0f172a 0%, var(--primary-color) 100%)',
  'linear-gradient(135deg, var(--text-dark) 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #0f172a 0%, #059669 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #db2777 100%)',
  'linear-gradient(135deg, #1a0a2e 0%, #7c3aed 100%)',
  'linear-gradient(135deg, var(--text-dark) 0%, #d97706 100%)',
];

export const RANK_CFG = [
  { emoji: '🥇', label: 'Meilleur match', scoreColor: 'var(--primary-color)', scoreBg: '#dbeafe', cardBg: '#f8fbff', border: '#bfdbfe' },
  { emoji: '🥈', label: '2ᵉ choix',       scoreColor: '#7c3aed', scoreBg: '#ede9fe', cardBg: '#fafafa',  border: '#e5e7eb' },
  { emoji: '🥉', label: '3ᵉ choix',       scoreColor: '#b45309', scoreBg: '#fef3c7', cardBg: '#fafafa',  border: '#e5e7eb' },
];
