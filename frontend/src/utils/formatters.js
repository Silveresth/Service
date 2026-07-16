// Date and price formatting utility functions

const JOURS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

/**
 * Formats a date into YYYY-MM-DD format.
 * @param {Date|string} d - The date to format
 * @returns {string} YYYY-MM-DD string
 */
export const fmtDate = (d) => {
  if (!d) return '';
  const date = typeof d === 'string' || typeof d === 'number' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/**
 * Formats a date into a localized French string.
 * @param {Date|string} d - The date to format
 * @returns {string} Localized French date string
 */
export const fmtDateFr = (d) => {
  if (!d) return '-';
  const date = typeof d === 'string' || typeof d === 'number' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '-';
  return `${JOURS[date.getDay()]} ${date.getDate()} ${MOIS[date.getMonth()]} ${date.getFullYear()}`;
};

/**
 * Formats a price into FCFA formatting (e.g., 5 000 F).
 * @param {number|string} price - The price to format
 * @returns {string} Formatted price with currency
 */
export const formatFCFA = (price) => {
  if (price === undefined || price === null || price === '') return 'Sur devis';
  const parsed = parseFloat(price);
  if (isNaN(parsed)) return 'Sur devis';
  return `${parsed.toLocaleString('fr-FR')} F`;
};

/**
 * Formats a price into FCFA with full text (e.g., 5 000 FCFA).
 * @param {number|string} price - The price to format
 * @returns {string} Formatted price with full currency name
 */
export const formatFCFAFull = (price) => {
  if (price === undefined || price === null || price === '') return 'Sur devis';
  const parsed = parseFloat(price);
  if (isNaN(parsed)) return 'Sur devis';
  return `${parsed.toLocaleString('fr-FR')} FCFA`;
};

/**
 * @returns {string} Upper-cased initials, e.g. "KM"
 */
export const getInitials = (name) => {
  if (!name) return 'C';
  const clean = name.trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.substring(0, 2).toUpperCase();
};

/**
 * Builds a WhatsApp deep-link URL prefixed with the Togo country code (+228).
 *
 * @param {string|number} phone   - Local phone number (without country code)
 * @param {string}        message - Pre-filled message text (will be URI-encoded)
 * @returns {string} WhatsApp URL, e.g. "https://wa.me/22890123456?text=..."
 */
export const formatWhatsAppUrl = (phone, message) => {
  const encoded = encodeURIComponent(message || '');
  return `https://wa.me/228${phone}?text=${encoded}`;
};

/**
 * Formats a date string using the French locale with optional Intl options.
 * Defaults to { day: 'numeric', month: 'long', year: 'numeric' }.
 *
 * @param {string|Date} dateStr - ISO date string or Date object
 * @param {Intl.DateTimeFormatOptions} [options] - Custom Intl options to override defaults
 * @returns {string} Localized French date string, e.g. "15 juillet 2026"
 */
export const formatDateLocale = (
  dateStr,
  options = { day: 'numeric', month: 'long', year: 'numeric' }
) => {
  if (!dateStr) return '-';
  const date = dateStr instanceof Date ? dateStr : new Date(dateStr);
  if (isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('fr-FR', options);
};

/**
 * Truncates a string to the given maximum length and appends an ellipsis
 * when the original text exceeds that length.
 *
 * @param {string} text      - The text to truncate
 * @param {number} [maxLength=120] - Maximum allowed character count
 * @returns {string} The original text or a truncated version ending in "…"
 */
export const truncateText = (text, maxLength = 120) => {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return `${text.substring(0, maxLength)}…`;
};

