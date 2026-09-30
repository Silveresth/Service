/* Données et actions de l'assistant de réservation (sans affichage) : service,
   champs des cinq étapes, validation étape par étape et envoi de la demande. */
import { useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { getCurrentPosition, reverseGeocode } from '../../../utils/geo';
import { tr } from '../../../i18n';
import useMedias from './useMedias';
import { CENTRE_LOME, NB_ETAPES, getProblemsForCategory } from './constantes';

const aujourdhui = () => new Date().toISOString().split('T')[0];

export default function useAssistantReservation({ navigation, serviceId, serviceInitial }) {
  const { user } = useAuth();
  const { showToast, showAlert } = useNotification();
  const medias = useMedias();

  const [etape, setEtape] = useState(1);
  const [service, setService] = useState(serviceInitial || null);
  const [chargementService, setChargementService] = useState(!serviceInitial && !!serviceId);

  // Étape 1 — planification ('planifiee' = valeur attendue par le serveur)
  const [typeDemande, setTypeDemande] = useState('urgente'); // 'urgente' | 'planifiee'
  const [date, setDate] = useState(aujourdhui);
  const [heure, setHeure] = useState('09:00');

  // Étape 2 — problème
  const [problemes, setProblemes] = useState([]);
  const [description, setDescription] = useState('');

  // Étape 3 — lieu
  const [lieu, setLieu] = useState('');
  const [precisions, setPrecisions] = useState('');
  const [seDeplacer, setSeDeplacer] = useState(false);
  const [gpsEnCours, setGpsEnCours] = useState(false);
  const [coords, setCoords] = useState(CENTRE_LOME);
  const [coordsChoisies, setCoordsChoisies] = useState(false); // vraie position choisie par le client ?

  // Étape 5 — paiement
  const [moyenPaiement, setMoyenPaiement] = useState('TMoney'); // 'TMoney' | 'Flooz' | 'Cash'
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    if (service || !serviceId) return;
    api
      .get(`/services/${serviceId}/`)
      .then((res) => setService(res.data))
      .catch((err) => console.warn('[Booking] Svc error:', err))
      .finally(() => setChargementService(false));
  }, [service, serviceId]);

  const optionsProblemes = getProblemsForCategory(service?.categorie?.nom || service?.nom || service?.titre);
  const basculerProbleme = (p) => setProblemes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));

  // Adresse lisible à partir des coordonnées (OpenStreetMap)
  const choisirSurCarte = async ({ lat, lng }) => {
    setCoords({ lat, lng });
    setCoordsChoisies(true);
    const trouve = await reverseGeocode(lat, lng);
    setLieu(trouve?.adresse || `${lat.toFixed(5)}, ${lng.toFixed(5)}`);
  };

  const utiliserMaPosition = async () => {
    setGpsEnCours(true);
    try {
      const pos = await getCurrentPosition();
      if (!pos) {
        showToast(tr('Localisation indisponible. Déplacez le marqueur sur la carte.'), 'warning');
        return;
      }
      await choisirSurCarte(pos);
      showToast(tr('Position GPS détectée avec succès !'), 'success');
    } finally {
      setGpsEnCours(false);
    }
  };

  /** Message d'erreur de l'étape en cours, ou '' si elle est complète. */
  const erreurEtape = () => {
    if (etape === 1 && typeDemande === 'planifiee') {
      if (!date || !heure) return tr('Spécifiez la date et l\'heure.');
      if (Number.isNaN(new Date(`${date}T${heure}:00`).getTime())) return tr('Date ou heure invalide (format AAAA-MM-JJ et HH:MM).');
    }
    if (etape === 2 && !description.trim() && problemes.length === 0) return tr('Veuillez sélectionner ou décrire le problème rencontré.');
    if (etape === 3 && !seDeplacer && !lieu.trim()) return tr('Veuillez indiquer l\'adresse d\'intervention.');
    if (etape === 4 && medias.enregistre) return tr('Arrêtez d\'abord l\'enregistrement vocal.');
    return '';
  };

  const envoyer = async () => {
    if (!user) {
      showToast(tr('Veuillez vous connecter pour confirmer la réservation'), 'info');
      navigation.navigate('Login');
      return;
    }
    const idService = service?.id || serviceId;
    if (!idService) {
      setErreur(tr('Service introuvable. Revenez à la fiche du service.'));
      return;
    }
    setEnvoi(true);
    setErreur('');
    try {
      const formData = new FormData();
      formData.append('service_id', String(idService));
      formData.append('type_demande', typeDemande);
      formData.append('date_debut', (typeDemande === 'planifiee' ? new Date(`${date}T${heure}:00`) : new Date()).toISOString());
      const lieuFinal = seDeplacer ? 'Déplacement chez le prestataire' : lieu;
      formData.append('lieu', precisions.trim() ? `${lieuFinal} (${precisions.trim()})` : lieuFinal);
      formData.append('client_se_deplace', seDeplacer ? 'true' : 'false');
      formData.append('notes', `${problemes.join(', ')}${description.trim() ? `\n${description.trim()}` : ''}`);
      // Coordonnées envoyées uniquement si le client a réellement indiqué sa position
      if (!seDeplacer && coordsChoisies) {
        formData.append('latitude', String(coords.lat.toFixed(6)));
        formData.append('longitude', String(coords.lng.toFixed(6)));
      }
      formData.append('moyen_paiement', moyenPaiement);
      medias.joindre(formData);

      await api.post('/reservations/reserver/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      await showAlert(
        tr('Votre demande a été enregistrée. Le prestataire va la consulter et vous confirmer dans les plus brefs délais.'),
        tr('Demande envoyée !')
      );
      navigation.navigate('Reservations');
    } catch (err) {
      console.warn('[Booking] Submit error:', err?.message);
      const msg =
        err.response?.data?.error ||
        err.response?.data?.detail ||
        err.response?.data?.non_field_errors?.[0] ||
        tr('Erreur lors de l\'envoi. Vérifiez votre connexion.');
      const bas = String(msg).toLowerCase();
      const limite = ['limit', 'quota', 'abonne', 'pack'].some((k) => bas.includes(k));
      if ((err.response?.status === 403 || err.response?.status === 400) && limite) {
        await showAlert(tr('{0}\n\nPassez à la Formule Plus pour des réservations illimitées.', [msg]), tr('Limite atteinte'));
        navigation.navigate('AbonnementClient');
        return;
      }
      setErreur(msg);
    } finally {
      setEnvoi(false);
    }
  };

  const suivant = () => {
    const probleme = erreurEtape();
    setErreur(probleme);
    if (probleme) return;
    if (etape < NB_ETAPES) setEtape(etape + 1);
    else envoyer();
  };

  return {
    etape, precedent: () => setEtape(etape - 1), suivant, envoi, erreur,
    service, chargementService,
    typeDemande, setTypeDemande, date, setDate, heure, setHeure,
    optionsProblemes, problemes, basculerProbleme, description, setDescription,
    lieu, setLieu, precisions, setPrecisions, seDeplacer, setSeDeplacer,
    coords, choisirSurCarte, utiliserMaPosition, gpsEnCours,
    medias,
    moyenPaiement, setMoyenPaiement,
  };
}
