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

  /* Artisans à proximité : distance RÉELLE calculée depuis la position GPS de
     l'utilisateur et les coordonnées de l'atelier du prestataire. Note et nombre
     d'avis réels (aucune valeur par défaut inventée). */
  const proches = useMemo(() => {
    if (!services.length) return [];
    const atelierParPrestataire = new Map();
    ateliers.forEach((a) => {
      const pid = a.prestataire?.id;
      if (pid && !atelierParPrestataire.has(pid)) atelierParPrestataire.set(pid, a);
    });

    const parPrestataire = new Map();
    services.forEach((s) => {
      const p = s.prestataire;
      if (!p?.id) return;
      const deja = parPrestataire.get(p.id);
      if (deja) {
        deja.nbAvis += s.nb_notes || 0;
        return;
      }
      const atelier = atelierParPrestataire.get(p.id);
      parPrestataire.set(p.id, {
        id: p.id,
        serviceId: s.id,
        nom: `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Artisan',
        metier: s.categorie?.nom || s.nom || 'Prestataire de service',
        note: p.note_moyenne ? Number(p.note_moyenne).toFixed(1) : null,
        nbAvis: s.nb_notes || 0,
        distanceKm: atelier && position ? distanceKm(position.lat, position.lng, atelier.latitude, atelier.longitude) : null,
        ville: p.ville || '',
        photo: p.photo_url || s.image_url,
        verifie: p.statut_verification === 'verifie',
        atelier: atelier || null,
        service: s,
      });
    });

    return Array.from(parPrestataire.values())
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
      .slice(0, 3);
  }, [services, ateliers, position]);

  // Métiers (catégories sans doublon de nom), les plus proposés en premier
  const metiers = useMemo(() => {
    const vus = new Set();
    const uniques = categories.filter((c) => {
      const cle = (c.nom || '').trim().toLowerCase();
      if (vus.has(cle)) return false;
      vus.add(cle);
      return true;
    });
    const nbServices = new Map();
    services.forEach((sv) => {
      const id = sv.categorie?.id ?? sv.categorie;
      if (id != null) nbServices.set(id, (nbServices.get(id) || 0) + 1);
    });
    return uniques.sort((x, y) => (nbServices.get(y.id) || 0) - (nbServices.get(x.id) || 0));
  }, [categories, services]);

  return { services, categories, chargement, rafraichissement, rafraichir, horsLigne, position, proches, metiers };
}
