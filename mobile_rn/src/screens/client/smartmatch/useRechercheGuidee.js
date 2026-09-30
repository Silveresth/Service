// Recherche guidée : description libre ou catégorie, rayon, priorité à la note.
import { useState } from 'react';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { getCurrentPosition } from '../../../utils/geo';
import { tr } from '../../../i18n';

export default function useRechercheGuidee() {
  const { showToast } = useNotification();
  const [categorie, setCategorie] = useState('');
  const [distanceMax, setDistanceMax] = useState(25);
  const [texte, setTexte] = useState('');
  const [mieuxNote, setMieuxNote] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [resultats, setResultats] = useState(null); // null = pas encore cherché
  const [message, setMessage] = useState('');
  const [horsRayon, setHorsRayon] = useState(false);
  const [filtresCompris, setFiltresCompris] = useState(null);

  const chercher = async () => {
    if (!categorie && !texte.trim()) {
      showToast(tr('Veuillez sélectionner une catégorie ou décrire votre besoin'), 'warning');
      return;
    }
    setChargement(true);
    setResultats(null);
    setMessage('');
    setHorsRayon(false);
    setFiltresCompris(null);

    // Distances calculées depuis la position RÉELLE du client
    const pos = await getCurrentPosition();
    if (!pos) {
      setChargement(false);
      showToast(tr('Activez la localisation pour trouver les artisans les plus proches.'), 'warning');
      return;
    }

    try {
      let res;
      const categories = categorie ? [categorie] : [];
      if (texte.trim()) {
        res = await api.post('/smart-match/nlp_match/', { query: texte.trim(), lat: pos.lat, lon: pos.lng, distance_max: distanceMax, categories });
        setFiltresCompris(res.data?.filters || null);
      } else {
        res = await api.post('/smart-match/match/', {
          lat: pos.lat,
          lon: pos.lng,
          categories,
          distance_max: parseFloat(distanceMax),
          mieux_note: mieuxNote,
        });
      }
      setResultats(res.data?.top_matches || []);
      setMessage(res.data?.message || '');
      setHorsRayon(!!res.data?.hors_rayon);
    } catch (err) {
      setResultats(null);
      // « Réseau » seulement s'il n'y a vraiment pas de réponse du serveur
      const d = err.response?.data;
      const erreur =
        (d && typeof d === 'object' && (d.error || d.message)) ||
        (err.response ? tr('La recherche n’a pas pu aboutir. Réessayez dans un instant.') : tr('Connexion impossible. Vérifiez votre réseau.'));
      showToast(erreur, 'error');
    } finally {
      setChargement(false);
    }
  };

  return {
    categorie, setCategorie, distanceMax, setDistanceMax, texte, setTexte, mieuxNote, setMieuxNote,
    chargement, chercher, resultats, message, horsRayon, filtresCompris,
  };
}
