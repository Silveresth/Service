/* Données de l'atelier du prestataire (sans affichage) : profil et atelier, position
   GPS (ville et adresse déduites), validation et enregistrement. */
import { useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useNotification } from '../../../context/NotificationContext';
import { getCurrentPosition, reverseGeocode } from '../../../utils/geo';
import { tr } from '../../../i18n';
import { unSeul } from '../../../utils/unSeul';

const JOURS_PAR_DEFAUT = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

export default function useAtelier() {
  const { showToast } = useNotification();
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [localisation, setLocalisation] = useState(false);

  const [typeLieu, setTypeLieu] = useState('Atelier');
  const [nom, setNom] = useState('');
  const [adresse, setAdresse] = useState('');
  const [ville, setVille] = useState('');
  const [telephone, setTelephone] = useState('');
  const [jours, setJours] = useState(JOURS_PAR_DEFAUT);
  const [transport, setTransport] = useState('Moto');
  const [experience, setExperience] = useState('');
  const [actif, setActif] = useState(true);
  const [latitude, setLatitude] = useState(6.12558);
  const [longitude, setLongitude] = useState(1.232456);
  const [atelierId, setAtelierId] = useState(null);

  // Chargement initial du profil et de l'atelier (chargement vaut déjà true)
  useEffect(() => {
    (async () => {
      try {
        const [profilRes, ateliersRes] = await Promise.all([
          api.get('/prestataire/profil/').catch(() => ({ data: {} })),
          api.get('/ateliers/mes_ateliers/').catch(() => ({ data: [] })),
        ]);
        const p = profilRes.data || {};
        if (p.type_lieu) setTypeLieu(p.type_lieu);
        if (p.nom_atelier) setNom(p.nom_atelier);
        if (p.adresse) setAdresse(p.adresse);
        if (p.ville) setVille(p.ville);
        if (Array.isArray(p.jours_travail)) setJours(p.jours_travail);
        if (p.moyen_transport) setTransport(p.moyen_transport);
        if (p.annees_experience) setExperience(String(p.annees_experience));

        const a = Array.isArray(ateliersRes.data) ? ateliersRes.data[0] : null;
        if (a) {
          setAtelierId(a.id);
          if (a.nom) setNom(a.nom);
          if (a.adresse) setAdresse(a.adresse);
          if (a.telephone) setTelephone(a.telephone);
          if (a.latitude) setLatitude(parseFloat(a.latitude));
          if (a.longitude) setLongitude(parseFloat(a.longitude));
          if (a.est_actif !== undefined) setActif(a.est_actif);
        }
      } catch (err) {
        console.warn('[Atelier] Load error:', err);
      } finally {
        setChargement(false);
      }
    })();
  }, []);

  // Ville et adresse réelles déduites de la position (OpenStreetMap), modifiables ensuite
  const appliquerPosition = async (lat, lng) => {
    setLatitude(lat);
    setLongitude(lng);
    const lieu = await reverseGeocode(lat, lng);
    if (lieu?.ville) setVille(lieu.ville);
    if (lieu?.adresse && !adresse.trim()) setAdresse(lieu.adresse);
  };

  const utiliserMaPosition = async () => {
    setLocalisation(true);
    try {
      const pos = await getCurrentPosition();
      if (!pos) {
        showToast(tr('Localisation refusée ou indisponible. Autorisez le GPS.'), 'warning');
        return;
      }
      await appliquerPosition(pos.lat, pos.lng);
      showToast(tr('Position GPS détectée avec succès !'), 'success');
    } finally {
      setLocalisation(false);
    }
  };

  const basculerJour = (jour) => setJours((prec) => (prec.includes(jour) ? prec.filter((j) => j !== jour) : [...prec, jour]));

  const enregistrer = () => unSeul('atelier', async () => {
    if (!nom.trim()) return showToast(tr('Veuillez renseigner le nom de l\'atelier / établissement.'), 'warning');
    if (!ville.trim()) return showToast(tr('Indiquez votre ville (ou touchez « Utiliser ma position actuelle »).'), 'warning');
    if (telephone.replace(/\D/g, '').length < 8) return showToast(tr('Numéro de téléphone de l\'atelier invalide (8 chiffres minimum).'), 'warning');

    setEnvoi(true);
    try {
      const donneesAtelier = {
        nom: nom.trim(),
        adresse: adresse.trim() || ville.trim(),
        telephone: telephone.trim(),
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        est_actif: actif,
      };
      if (atelierId) {
        await api.patch(`/ateliers/${atelierId}/`, donneesAtelier);
      } else {
        const res = await api.post('/ateliers/', donneesAtelier);
        if (res.data?.id) setAtelierId(res.data.id);
      }
      // Profil du prestataire
      await api.patch('/prestataire/profil/', {
        nom_atelier: nom.trim(),
        type_lieu: typeLieu,
        adresse: adresse.trim(),
        ville: ville.trim(),
        jours_travail: jours,
        moyen_transport: transport,
        annees_experience: parseInt(experience, 10) || 0,
      });
      showToast(tr('Atelier et localisation enregistrés avec succès !'), 'success');
    } catch (err) {
      const d = err.response?.data;
      const detail = d && typeof d === 'object' ? d.error || d.detail || Object.values(d).flat().find((v) => typeof v === 'string') : null;
      showToast(detail || tr('Erreur lors de la sauvegarde de votre atelier.'), 'error');
    } finally {
      setEnvoi(false);
    }
  });

  return {
    chargement, envoi, localisation,
    typeLieu, setTypeLieu, nom, setNom, adresse, setAdresse, ville, setVille, telephone, setTelephone,
    jours, basculerJour, transport, setTransport, experience, setExperience, actif, setActif,
    latitude, longitude, appliquerPosition, utiliserMaPosition, enregistrer,
  };
}
