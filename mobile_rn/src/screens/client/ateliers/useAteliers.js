/* Données de l'écran Ateliers (sans affichage) : ateliers, distance réelle depuis la
   position de l'utilisateur, villes renseignées par les prestataires, filtres, marqueurs. */
import { useEffect, useMemo, useState } from 'react';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { distanceKm, formatDistance, getCurrentPosition } from '../../../utils/geo';
import { tr } from '../../../i18n';

export const TOUTES = 'Toutes';

export const nomPrestataire = (p) => `${p?.user?.first_name || ''} ${p?.user?.last_name || ''}`.trim() || p?.user?.username || tr('Artisan');

export default function useAteliers() {
  const { showToast } = useNotification();
  const [ateliers, setAteliers] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState('');
  const [ville, setVille] = useState(TOUTES);
  const [position, setPosition] = useState(null);

  // Lecture seule (l'état n'est modifié qu'à la réponse) ; recharger y ajoute l'indicateur
  const lire = () =>
    api
      .get('/ateliers/')
      .then((res) => setAteliers(Array.isArray(res.data) ? res.data : res.data?.results || []))
      .catch(() => showToast(tr('Impossible de charger les ateliers.'), 'error'))
      .finally(() => setChargement(false));

  const recharger = () => {
    setChargement(true);
    return lire();
  };

  useEffect(() => {
    lire(); // chargement vaut déjà true au premier affichage
    getCurrentPosition().then((pos) => pos && setPosition(pos));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- chargement initial

  // Distance réelle depuis la position de l'utilisateur
  const avecDistance = useMemo(
    () =>
      ateliers.map((a) => ({
        ...a,
        distance: position ? distanceKm(position.lat, position.lng, a.latitude, a.longitude) : null,
        ville: (a.prestataire?.ville || '').trim(),
      })),
    [ateliers, position]
  );

  // Villes RÉELLES : celles renseignées par les prestataires (aucune liste figée)
  const villes = useMemo(() => {
    const ensemble = new Set(avecDistance.map((a) => a.ville).filter(Boolean));
    return [TOUTES, ...Array.from(ensemble).sort((x, y) => x.localeCompare(y, 'fr'))];
  }, [avecDistance]);

  const filtres = useMemo(() => {
    const q = recherche.toLowerCase().trim();
    return avecDistance
      .filter((a) => {
        const correspond =
          !q ||
          a.nom?.toLowerCase().includes(q) ||
          a.adresse?.toLowerCase().includes(q) ||
          a.ville.toLowerCase().includes(q) ||
          nomPrestataire(a.prestataire).toLowerCase().includes(q) ||
          a.prestataire?.specialite?.toLowerCase().includes(q);
        return correspond && (ville === TOUTES || a.ville === ville);
      })
      .sort((x, y) => (x.distance ?? Infinity) - (y.distance ?? Infinity));
  }, [avecDistance, recherche, ville]);

  const marqueurs = useMemo(
    () =>
      filtres
        .filter((a) => a.latitude && a.longitude)
        .map((a) => ({
          id: a.id,
          lat: parseFloat(a.latitude),
          lng: parseFloat(a.longitude),
          title: a.nom,
          snippet: [a.adresse, a.distance != null ? formatDistance(a.distance) : null].filter(Boolean).join(' • '),
        })),
    [filtres]
  );

  return { chargement, recharger, recherche, setRecherche, ville, setVille, villes, filtres, marqueurs, position };
}
