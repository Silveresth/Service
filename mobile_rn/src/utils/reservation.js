import api from '../api/axios';
import { tr, langueCourante } from '../i18n';

/* ── Statuts de réservation (mêmes libellés que la version Capacitor) ── */
export const STATUS_CONFIG = {
  en_attente:          { label: 'En attente',      color: '#f59e0b', icon: 'hourglass-outline',     desc: 'En attente de confirmation du prestataire.' },
  en_attente_paiement: { label: 'Paiement requis', color: '#3b82f6', icon: 'card',                  desc: 'En attente de votre paiement Mobile Money.' },
  confirmee:           { label: 'Confirmée',       color: '#38bdf8', icon: 'checkmark-circle',      desc: 'Le prestataire a accepté votre demande.' },
  en_cours:            { label: 'En cours',        color: '#a855f7', icon: 'construct',             desc: "L'intervention est en cours." },
  terminee:            { label: 'Terminée',        color: '#388e3c', icon: 'ribbon',                desc: 'Intervention terminée avec succès.' },
  annulee:             { label: 'Annulée',         color: '#ef4444', icon: 'close-circle',          desc: 'La réservation a été annulée.' },
  refusee:             { label: 'Refusée',         color: '#ef4444', icon: 'ban',                   desc: "Le prestataire n'est pas disponible." },
  en_litige:           { label: 'En litige',       color: '#b45309', icon: 'warning',               desc: "Litige déclaré. En attente de l'administrateur." },
};

/* Ordre des étapes pour la barre de progression */
export const STEPS = ['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours', 'terminee'];

export const getStatusCfg = (statut) => {
  const cfg = STATUS_CONFIG[statut] || { label: statut || '—', color: '#94a3b8', icon: 'ellipse-outline', desc: '' };
  return { ...cfg, label: tr(cfg.label), desc: tr(cfg.desc) };
};

export const isCash = (mp) => {
  if (!mp) return false;
  const s = String(mp).toLowerCase();
  return s === 'cash' || s.includes('espece') || s.includes('espèce');
};

export const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString(langueCourante() === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    : null;

export const fmtMontant = (m) => `${Number(m || 0).toLocaleString('fr-FR')} FCFA`;

/** Numéro Mobile Money togolais sur 8 chiffres (même règle que le serveur), ou null.
 * Accepte « 90 00 00 00 », « +228 90000000 », « 00228… ». */
export const numeroMobileMoney = (saisie) => {
  let chiffres = String(saisie || '').replace(/\D/g, '');
  if (chiffres.startsWith('00228')) chiffres = chiffres.slice(5);
  else if (chiffres.startsWith('228') && chiffres.length === 11) chiffres = chiffres.slice(3);
  return /^[279]\d{7}$/.test(chiffres) ? chiffres : null;
};
export const MESSAGE_NUMERO_INVALIDE = 'Numéro Mobile Money invalide (8 chiffres, ex : 90 00 00 00).';

// Normalise les URLs médias renvoyées par le backend (relatives ou /api/media/)
export const getMediaUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('http') || url.startsWith('file:') || url.startsWith('content:')) {
    return url.includes('/api/media/') ? url.replace('/api/media/', '/media/') : url;
  }
  let base = api.defaults.baseURL || 'https://apk-back.onrender.com/api/';
  let cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  if (cleanBase.endsWith('/api')) cleanBase = cleanBase.slice(0, -4);
  return cleanBase + (url.startsWith('/') ? url : `/${url}`);
};

export const getReservationMedia = (r) => {
  if (!r) return { photos: [], video: '', audio: '' };
  const photos = [r.photo_1_url, r.photo_2_url, r.photo_3_url, r.photo_4_url, r.photo_5_url]
    .map(getMediaUrl)
    .filter(Boolean);
  return { photos, video: getMediaUrl(r.video_url), audio: getMediaUrl(r.audio_url) };
};

const fullName = (u) => (u ? `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.username || '' : '');

/** Nom affichable d'un prestataire (objet PublicPrestataire du backend). */
export const nomPrestataire = (p, fallback = tr('Artisan')) => fullName(p?.user) || fallback;

/** Note moyenne réelle formatée, ou null s'il n'y a encore aucun avis. */
export const noteAffichee = (note) => (note ? Number(note).toFixed(1) : null);

// ReservationSerializer : client = { user: {...}, username }
export const getClientName = (r) => fullName(r?.client?.user) || r?.client?.username || tr('Client');

// ReservationSerializer : service.prestataire = { user: {...}, ... }
export const getPrestataireName = (r) => fullName(r?.service?.prestataire?.user) || tr('Artisan certifié');

export const getClientPhone = (r) => r?.client?.user?.telephone || '';
export const getPrestatairePhone = (r) => r?.service?.prestataire?.user?.telephone || '';

export const extractList = (data) => (Array.isArray(data) ? data : data?.results || []);

// Messages du serveur (en français) traduits s'ils sont connus du dictionnaire
export const apiError = (err, fallback) => tr(messageApi(err, fallback));

const messageApi = (err, fallback) => {
  const d = err?.response?.data;
  if (!d) return fallback;
  if (typeof d === 'string') return fallback;
  if (Array.isArray(d)) return typeof d[0] === 'string' ? d[0] : fallback;
  if (d.error) return d.error;
  if (d.detail) return d.detail;
  const first = Object.values(d)[0];
  if (Array.isArray(first) && typeof first[0] === 'string') return first[0];
  return fallback;
};
