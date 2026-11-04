// Données fixes de l'écran Réservations
import { getClientName, getClientPhone, getPrestataireName, getPrestatairePhone } from '../../../utils/reservation';

// Cache PAR COMPTE et PAR MODE (client / artisan) : jamais les réservations d'un autre compte
export const PREFIXE_CACHE_RESERVATIONS = 'sm_cached_reservations';
export const cleCache = (user) => `${PREFIXE_CACHE_RESERVATIONS}_${user?.id || 'aucun'}_${user?.type_compte || ''}`;

// Mêmes statuts que le serveur (APPEL_STATUTS_AUTORISES)
export const APPEL_STATUTS = ['en_attente_paiement', 'confirmee', 'en_cours', 'en_litige'];

// Trois filtres seulement (au lieu d'un par statut) : plus facile à comprendre
export const TABS = [
  { id: 'TOUT', label: 'Toutes', icone: 'list' },
  { id: 'en_cours', label: 'En cours', icone: 'time', statuts: ['en_attente', 'en_attente_paiement', 'confirmee', 'en_cours', 'en_litige'] },
  { id: 'finies', label: 'Finies', icone: 'checkmark-done', statuts: ['terminee', 'annulee', 'refusee'] },
];

/** La réservation entre-t-elle dans le filtre choisi ? */
export const dansFiltre = (filtre, reservation) => {
  const tab = TABS.find((t) => t.id === filtre);
  return !tab?.statuts || tab.statuts.includes(reservation.statut);
};

export const LITIGE_MOTIFS = [
  'Travail non conforme',
  'Retard important',
  'Prestation non effectuée',
  'Comportement inapproprié',
  'Autre',
];

/** Destination GPS vers l'atelier (le client se déplace) ou vers le client. */
export const destinationAtelier = (item) => ({
  latitude: item.prestataire_latitude || 6.12558,
  longitude: item.prestataire_longitude || 1.232456,
  nom: `Atelier : ${getPrestataireName(item)}`,
  adresse: item.prestataire_adresse || "Adresse de l'atelier",
  telephone: getPrestatairePhone(item),
  reservationId: APPEL_STATUTS.includes(item.statut) ? item.id : null,
  correspondant: getPrestataireName(item),
});

export const destinationClient = (item) => ({
  latitude: item.latitude,
  longitude: item.longitude,
  nom: `Client : ${getClientName(item)}`,
  adresse: item.lieu || 'Adresse du client',
  telephone: getClientPhone(item),
  reservationId: APPEL_STATUTS.includes(item.statut) ? item.id : null,
  correspondant: getClientName(item),
});
