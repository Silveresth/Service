/* Formulaire d'une prestation (création ou modification), sans affichage : champs,
   photo de couverture, galerie (ajouts et suppressions), envoi. */
import { useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { tr } from '../../../i18n';
import { unSeul } from '../../../utils/unSeul';

const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

export default function useFormulaireService({ navigation, serviceId, service }) {
  const { showToast } = useNotification();
  const modification = !!serviceId;

  const [categories, setCategories] = useState([]);
  const [titre, setTitre] = useState(service?.nom || service?.titre || '');
  const [categorie, setCategorie] = useState(service?.categorie?.id || service?.categorie || '');
  // Le serveur expose « prix » comme libellé (« Prix sur devis ») : pré-rempli seulement s'il est numérique
  const [prix, setPrix] = useState(typeof service?.prix === 'number' ? String(service.prix) : '');
  const [description, setDescription] = useState(service?.description || '');
  const [couverture, setCouverture] = useState(service?.image_url || service?.image || null);
  const [visible, setVisible] = useState(service?.disponibilite !== false);
  const [nouvellesPhotos, setNouvellesPhotos] = useState([]); // assets choisis
  const [galerie, setGalerie] = useState(service?.images || []); // photos déjà en ligne
  const [aSupprimer, setASupprimer] = useState([]);
  const [envoi, setEnvoi] = useState(false);

  // Modification : service complet (galerie, visibilité…)
  useEffect(() => {
    if (!serviceId) return;
    api
      .get(`/services/${serviceId}/`)
      .then((res) => {
        const s = res.data;
        setTitre(s.nom || '');
        setCategorie(s.categorie?.id || '');
        setDescription(s.description || '');
        setVisible(s.disponibilite !== false);
        if (s.image_url) setCouverture(s.image_url);
        setGalerie(s.images || []);
      })
      .catch(() => showToast(tr('Erreur lors du chargement du service à modifier.'), 'error'));
  }, [serviceId, showToast]);

  useEffect(() => {
    api
      .get('/categories/')
      .then((res) => {
        const liste = Array.isArray(res.data) ? res.data : [];
        setCategories(liste);
        // Première catégorie choisie par défaut si aucune ne l'est
        if (liste.length > 0) setCategorie((c) => c || liste[0].id);
      })
      .catch((err) => console.warn('[AjouterService] Categories fetch error:', err));
  }, []);

  const choisirCouverture = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast(tr('Permission photo nécessaire pour choisir une image'), 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.8 });
      if (!res.canceled && res.assets?.length) setCouverture(res.assets[0].uri);
    } catch (e) {
      console.warn('[ImagePicker] error:', e);
    }
  };

  const ajouterPhotos = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showToast(tr('Permission photo nécessaire'), 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
      if (!res.canceled && res.assets) setNouvellesPhotos((prec) => [...prec, ...res.assets]);
    } catch (e) {
      console.warn('[ImagePicker] error:', e);
    }
  };

  const retirerPhotoEnLigne = (img) => {
    setASupprimer((prec) => [...prec, img.id]);
    setGalerie((prec) => prec.filter((i) => i.id !== img.id));
  };
  const retirerNouvellePhoto = (idx) => setNouvellesPhotos((prec) => prec.filter((_, i) => i !== idx));

  const envoyer = () => unSeul('formulaire-service', async () => {
    if (!titre.trim()) return showToast(tr('Veuillez renseigner un titre de prestation'), 'warning');
    if (!categorie) return showToast(tr('Veuillez choisir une catégorie'), 'warning');
    setEnvoi(true);
    try {
      const fd = new FormData();
      fd.append('nom', titre.trim());
      fd.append('categorie_id', String(categorie));
      fd.append('description', description.trim());
      fd.append('disponibilite', visible ? 'true' : 'false');
      if (prix && !Number.isNaN(Number(prix))) fd.append('prix', prix.trim());
      nouvellesPhotos.forEach((f, i) => fd.append('uploaded_images', { uri: f.uri, name: f.fileName || `galerie_${i}.jpg`, type: f.mimeType || 'image/jpeg' }));
      if (couverture && !couverture.startsWith('http')) {
        const nom = couverture.split('/').pop() || 'photo.jpg';
        const ext = /\.(\w+)$/.exec(nom);
        fd.append('image', { uri: couverture, name: nom, type: ext ? `image/${ext[1]}` : 'image/jpeg' });
      }

      if (modification) {
        await api.patch(`/services/${serviceId}/`, fd, multipart);
        // Photos de galerie retirées : seulement une fois la fiche enregistrée (rien n'est
        // perdu si l'enregistrement échoue), en parallèle
        await Promise.all(
          aSupprimer.map((id) =>
            api.post(`/services/${serviceId}/supprimer_image/`, { image_id: id }).catch((err) =>
              console.warn('[AjouterService] delete image error:', err?.message))
          )
        );
        showToast(tr('Prestation mise à jour !'), 'success');
      } else {
        await api.post('/services/', fd, multipart);
        showToast(tr('Prestation publiée avec succès !'), 'success');
      }
      navigation.goBack();
    } catch (err) {
      console.warn('[AjouterService] Submit error:', err?.message);
      const d = err.response?.data;
      const erreurChamp = d && typeof d === 'object' ? Object.values(d).flat().find((v) => typeof v === 'string') : null;
      showToast(d?.detail || d?.error || erreurChamp || tr('Erreur lors de la publication.'), 'error');
    } finally {
      setEnvoi(false);
    }
  });

  return {
    modification, categories, titre, setTitre, categorie, setCategorie, prix, setPrix, description, setDescription,
    couverture, choisirCouverture, visible, setVisible, galerie, nouvellesPhotos, ajouterPhotos,
    retirerPhotoEnLigne, retirerNouvellePhoto, envoi, envoyer,
  };
}
