/* Données de l'accueil (sans affichage) : services, catégories et ateliers (avec
   cache hors connexion), position réelle de l'utilisateur, artisans les plus proches. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../../../api/axios';
import { distanceKm, getCurrentPosition } from '../../../utils/geo';

const liste = (data) => (Array.isArray(data) ? data : data?.results || []);

export default function useAccueil() {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [ateliers, setAteliers] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [horsLigne, setHorsLigne] = useState(false);
  const [position, setPosition] = useState(null); // position GPS réelle, null tant qu'inconnue

  useEffect(() => {
    getCurrentPosition({ withAddress: true }).then((pos) => pos && setPosition(pos));
  }, []);

  // Lecture réseau ; en cas d'échec, dernières données gardées sur le téléphone
  const lire = useCallback(
    () =>
      Promise.all([api.get('/services/'), api.get('/categories/'), api.get('/ateliers/').catch(() => ({ data: [] }))])
        .then(async ([sRes, cRes, aRes]) => {
          const sData = liste(sRes.data);
          const cData = liste(cRes.data);
          setServices(sData);
          setCategories(cData);
          setAteliers(liste(aRes.data));
          setHorsLigne(false);
          await AsyncStorage.setItem('sm_cached_services', JSON.stringify(sData));
          await AsyncStorage.setItem('sm_cached_categories', JSON.stringify(cData));
        })
        .catch(async (err) => {
          console.warn('[HomeScreen] Fetch fallback cache:', err);
          try {
            const cachedS = await AsyncStorage.getItem('sm_cached_services');
            const cachedC = await AsyncStorage.getItem('sm_cached_categories');
            if (cachedS) setServices(JSON.parse(cachedS));
            if (cachedC) setCategories(JSON.parse(cachedC));
          } catch {
            // cache illisible : on garde les listes vides
          }
          setHorsLigne(true);
        })
        .finally(() => {
          setChargement(false);
          setRafraichissement(false);
        }),
    []
  );

  useEffect(() => {
    lire();
  }, [lire]);

  const rafraichir = () => {
    setRafraichissement(true);
    lire();
  };

  /* Services à proximité : distance RÉELLE calculée depuis la position GPS de
     l'utilisateur et les coordonnées de l'atelier du prestataire (les quatre plus proches ;
     sans position, les premiers du catalogue). */
  const proches = useMemo(() => {
    if (!services.length) return [];
    const atelierParPrestataire = new Map();
    ateliers.forEach((at) => {
      const pid = at.prestataire?.id;
      if (pid && !atelierParPrestataire.has(pid)) atelierParPrestataire.set(pid, at);
    });
    return services
      .map((service) => {
        const atelier = atelierParPrestataire.get(service.prestataire?.id) || null;
        const dist = atelier && position ? distanceKm(position.lat, position.lng, atelier.latitude, atelier.longitude) : null;
        return { service, atelier, distanceKm: dist };
      })
      .sort((x, y) => (x.distanceKm ?? Infinity) - (y.distanceKm ?? Infinity))
      .slice(0, 4);
  }, [services, ateliers, position]);

  // Catégories sans doublon (même nom), rangées par colonnes de deux
  const colonnesCategories = useMemo(() => {
    const vus = new Set();
    const uniques = categories.filter((c) => {
      const cle = (c.nom || '').trim().toLowerCase();
      if (vus.has(cle)) return false;
      vus.add(cle);
      return true;
    });
    const colonnes = [];
    for (let i = 0; i < uniques.length; i += 2) colonnes.push(uniques.slice(i, i + 2));
    return colonnes;
  }, [categories]);

  return { services, categories, chargement, rafraichissement, rafraichir, horsLigne, position, proches, colonnesCategories };
}
