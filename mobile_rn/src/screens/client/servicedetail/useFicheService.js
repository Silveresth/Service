/* Données de la fiche d'un service (sans affichage) : service et avis, favori,
   atelier du prestataire. */
import { useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { noteAffichee } from '../../../utils/reservation';
import { tr } from '../../../i18n';

export default function useFicheService(id, navigation) {
  const { user } = useAuth();
  const { showToast } = useNotification();
  const [service, setService] = useState(null);
  const [avis, setAvis] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [favori, setFavori] = useState(false);
  const [atelier, setAtelier] = useState(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([api.get(`/services/${id}/`), api.get(`/evaluations/?service=${id}`).catch(() => ({ data: [] }))])
      .then(([sRes, eRes]) => {
        setService(sRes.data);
        const evals = eRes.data?.results || eRes.data || [];
        setAvis(Array.isArray(evals) ? evals : []);
      })
      .catch((err) => console.warn('[ServiceDetail] Fetch error:', err))
      .finally(() => setChargement(false));
  }, [id]);

  const prestataireId = service?.prestataire?.id;

  // Favori ?
  useEffect(() => {
    if (!user || !prestataireId) return;
    api
      .get('/favoris/')
      .then((res) => setFavori((res.data || []).some((f) => f.prestataire === prestataireId)))
      .catch(() => {});
  }, [prestataireId, user]);

  // Atelier actif du prestataire
  useEffect(() => {
    if (!prestataireId) return;
    api
      .get('/ateliers/', { params: { prestataire: prestataireId } })
      .then((res) => {
        const liste = res.data?.results || res.data || [];
        const trouve = liste.find((a) => a.est_actif && a.prestataire?.id === prestataireId);
        if (trouve) setAtelier(trouve);
      })
      .catch(() => {});
  }, [prestataireId]);

  const basculerFavori = async () => {
    if (!user) {
      showToast(tr('Connectez-vous pour ajouter aux favoris'), 'info');
      navigation.navigate('Login');
      return;
    }
    try {
      const res = await api.post('/favoris/toggle/', { prestataire: prestataireId });
      const ajoute = res.data?.status === 'added';
      setFavori(ajoute);
      showToast(ajoute ? tr('Ajouté aux favoris') : tr('Retiré des favoris'), ajoute ? 'success' : 'info');
    } catch (err) {
      console.warn('[ServiceDetail] Fav error:', err);
    }
  };

  // Chargement : premier affichage, ou service affiché différent de celui demandé
  const enChargement = chargement || (!!service && String(service.id) !== String(id));
  const note = avis.length
    ? (avis.reduce((acc, a) => acc + a.note, 0) / avis.length).toFixed(1)
    : noteAffichee(service?.note_avg || service?.prestataire?.note_moyenne);

  return { user, service, avis, note, enChargement, favori, basculerFavori, atelier };
}
