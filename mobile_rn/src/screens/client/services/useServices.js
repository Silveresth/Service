/* Données de la liste des services (sans affichage) : services, catégories et ateliers,
   filtre par catégorie et recherche, tri par distance réelle puis par note. */
import { useEffect, useMemo, useState } from 'react';
import api from '../../../api/axios';
import { distanceKm, getCurrentPosition } from '../../../utils/geo';

const liste = (data) => {
  const l = data?.results || data || [];
  return Array.isArray(l) ? l : [];
};

export default function useServices(route) {
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [ateliers, setAteliers] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState('');
  const [categorie, setCategorie] = useState(route.params?.categoryId || 'all');
  const [position, setPosition] = useState(null);

  const localiser = () => getCurrentPosition({ withAddress: true }).then((pos) => pos && setPosition(pos));
  useEffect(() => {
    localiser();
  }, []);

  // Nouvelle catégorie demandée par la navigation : elle devient le filtre actif
  // (ajustement pendant l'affichage, uniquement quand le paramètre change)
  const categorieDemandee = route.params?.categoryId;
  const [derniereDemande, setDerniereDemande] = useState(categorieDemandee);
  if (categorieDemandee !== derniereDemande) {
    setDerniereDemande(categorieDemandee);
    if (categorieDemandee) setCategorie(categorieDemandee);
  }

  const prestataireId = route.params?.prestataireId;

  // Lecture seule (l'état n'est modifié qu'à la réponse) ; recharger y ajoute l'indicateur
  const lire = () => {
    const params = prestataireId ? { prestataire: prestataireId } : {}; // filtre serveur sur un prestataire
    return Promise.all([api.get('/categories/'), api.get('/services/', { params }), api.get('/ateliers/', { params }).catch(() => ({ data: [] }))])
      .then(([cRes, sRes, aRes]) => {
        setAteliers(liste(aRes.data));
        setCategories(Array.isArray(cRes.data) ? cRes.data : []);
        setServices(liste(sRes.data));
      })
      .catch((err) => console.warn('[ServicesScreen] Error fetching services:', err))
      .finally(() => setChargement(false));
  };

  const recharger = () => {
    setChargement(true);
    return lire();
  };

  useEffect(() => {
    lire();
  }, [prestataireId]); // eslint-disable-line react-hooks/exhaustive-deps -- relire pour un autre prestataire

  const filtres = useMemo(() => {
    const q = recherche.toLowerCase().trim();
    return services.filter((svc) => {
      if (categorie !== 'all' && String(svc.categorie?.id || svc.categorie) !== String(categorie)) return false;
      if (!q) return true;
      const u = svc.prestataire?.user;
      return (
        (svc.nom || svc.titre)?.toLowerCase().includes(q) ||
        svc.description?.toLowerCase().includes(q) ||
        u?.username?.toLowerCase().includes(q) ||
        u?.first_name?.toLowerCase().includes(q) ||
        u?.last_name?.toLowerCase().includes(q)
      );
    });
  }, [services, categorie, recherche]);

  const proches = useMemo(() => {
    const atelierParPrestataire = new Map();
    ateliers.forEach((a) => {
      const pid = a.prestataire?.id;
      if (pid && !atelierParPrestataire.has(pid)) atelierParPrestataire.set(pid, a);
    });
    return filtres
      .map((svc) => {
        const atelier = atelierParPrestataire.get(svc.prestataire?.id) || null;
        const dist = atelier && position ? distanceKm(position.lat, position.lng, atelier.latitude, atelier.longitude) : null;
        return { svc, atelier, dist };
      })
      .sort((a, b) => {
        if ((a.dist ?? Infinity) !== (b.dist ?? Infinity)) return (a.dist ?? Infinity) - (b.dist ?? Infinity);
        return (Number(b.svc.note_avg) || 0) - (Number(a.svc.note_avg) || 0);
      });
  }, [filtres, ateliers, position]);

  const effacerFiltres = () => {
    setRecherche('');
    setCategorie('all');
  };

  return {
    categories, chargement, recharger, recherche, setRecherche, categorie, setCategorie,
    filtres, proches, position, localiser, effacerFiltres,
  };
}
