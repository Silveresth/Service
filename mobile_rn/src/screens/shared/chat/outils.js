// Données fixes et petites fonctions de la messagerie
import { tr } from '../../../i18n';

export const CHAT_COLORS = ['#10b981', '#3b82f6', '#ec4899', '#f59e0b', '#a855f7', '#0284c7'];
const CHAT_OPEN_STATUTS = ['en_attente_paiement', 'confirmee', 'en_cours', 'terminee'];
export const CHAT_CLOSED_STATUTS = ['terminee', 'annulee'];
// Appel interne possible une fois la réservation confirmée (mêmes règles que le backend)
export const APPEL_STATUTS = ['en_attente_paiement', 'confirmee', 'en_cours', 'en_litige'];

/** Couleurs de la messagerie, à la manière de WhatsApp (fond, bulles, accusés). */
export const paletteChat = (theme) => {
  const sombre = theme.statusBarStyle === 'light';
  return {
    sombre,
    fond: sombre ? '#0b141a' : '#efeae2',
    moi: sombre ? '#005c4b' : '#d9fdd3',
    autre: sombre ? '#202c33' : '#ffffff',
    texte: sombre ? '#e9edef' : '#111b21',
    doux: sombre ? '#8696a0' : '#667781',
    barre: sombre ? '#1f2c34' : '#f0f2f5',
    champ: sombre ? '#2a3942' : '#ffffff',
    jour: sombre ? '#182229' : '#ffffff',
    lien: sombre ? '#53bdeb' : '#027eb5',
    citation: sombre ? 'rgba(0,0,0,0.24)' : 'rgba(0,0,0,0.05)',
    correspondant: '#7c5cff',
    lu: '#53bdeb',
    // Vert foncé de WhatsApp : familier, et le texte blanc reste lisible dessus (« Appeler », « Envoyer »)
    vert: '#008069',
  };
};

/** Deux messages se suivent dans un même groupe (même auteur, même jour) : pas de nouvelle « queue ». */
export const memeGroupe = (m, precedent, estAMoi) =>
  !!precedent &&
  estAMoi(m) === estAMoi(precedent) &&
  !!m.date_envoi &&
  !!precedent.date_envoi &&
  new Date(m.date_envoi).toDateString() === new Date(precedent.date_envoi).toDateString();

export const isChatAllowed =(r) => !!r && (r.confirmation || CHAT_OPEN_STATUTS.includes(r.statut));

export const getInitials = (name) =>
  (name || '')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'AB';

// Horodatages (hors des composants : l'heure courante n'est pas lue pendant l'affichage)
export const idTemporaire = () => `temp-${Date.now()}`;
export const nomFichier = (prefixe, ext) => `${prefixe}_${Date.now()}.${ext}`;
/** Un message peut être supprimé pour tout le monde pendant une heure. */
export const envoyeIlYaMoinsDUneHeure = (dateStr) => Date.now() - new Date(dateStr).getTime() < 3600 * 1000;

export const formatTime = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d) / 1000);
  if (diff < 86400) return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (diff < 172800) return tr('Hier');
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};

// Séparateur de date entre les messages (Aujourd'hui, Hier, 12 septembre…)
export const libelleJour = (dateStr) => {
  const d = new Date(dateStr);
  const auj = new Date();
  const hier = new Date();
  hier.setDate(auj.getDate() - 1);
  if (d.toDateString() === auj.toDateString()) return tr("Aujourd'hui");
  if (d.toDateString() === hier.toDateString()) return tr('Hier');
  return d.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== auj.getFullYear() ? { year: 'numeric' } : {}),
  });
};

export const formatSeconds = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export const isVideoUrl = (url) => {
  if (!url) return false;
  const u = url.toLowerCase().split('?')[0];
  return /\.(mp4|webm|mov|m4v|3gp|ogg)$/.test(u) || u.includes('/video/');
};

/** Aperçu d'un message (réponse citée). */
export const apercuMessage = (m) => m.contenu || (m.audio_url ? tr('Message vocal') : m.image_url ? tr('Photo') : '');
