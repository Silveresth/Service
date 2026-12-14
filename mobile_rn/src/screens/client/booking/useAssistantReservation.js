/* Données et actions de l'assistant de réservation (sans affichage) : service,
   les trois questions (problème, lieu, moment), la vérification et l'envoi. */
import { useEffect, useState } from 'react';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { getCurrentPosition, reverseGeocode } from '../../../utils/geo';
import { tr } from '../../../i18n';
import useMedias from './useMedias';
import { CENTRE_LOME, NB_ETAPES, getProblemsForCategory } from './constantes';
import { unSeul } from '../../../utils/unSeul';

// Date locale AAAA-MM-JJ, décalée de « jours » jours
const jourDans = (jours) => {
  const d = new Date();
  d.setDate(d.getDate() + jours);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function useAssistantReservation({ navigation, serviceId, serviceInitial }) {
  const { user } = useAuth();
  const { showToast, showAlert } = useNotification();
  const medias = useMedias();

  const [etape, setEtape] = useState(1);
  const [service, setService] = useState(serviceInitial || null);
  const [chargementService, setChargementService] = useState(!serviceInitial && !!serviceId);

  // Étape 3 — moment : « maintenant » (demande urgente) ou un jour + un moment de la journée
  // ('planifiee' = valeur attendue par le serveur)
  const [quand, setQuand] = useState('maintenant'); // 'maintenant' | 'aujourdhui' | 'demain' | 'autre'
  const [date, setDate] = useState(() => jourDans(0));
  const [heure, setHeure] = useState('');
  const typeDemande = quand === 'maintenant' ? 'urgente' : 'planifiee';

  const choisirQuand = (valeur) => {
    setQuand(valeur);
    setErreur('');
    if (valeur === 'aujourdhui') setDate(jourDans(0));
    if (valeur === 'demain') setDate(jourDans(1));
    if (valeur === 'autre') setDate(jourDans(2));
  };

  // Étape 1 — problème
  const [problemes, setProblemes] = useState([]);
  const [description, setDescription] = useState('');

  // Étape 2 — lieu
  const [lieu, setLieu] = useState('');
  const [precisions, setPrecisions] = useState('');
  const [seDeplacer, setSeDeplacer] = useState(false);
  const [gpsEnCours, setGpsEnCours] = useState(false);
  const [coords, setCoords] = useState(CENTRE_LOME);
  const [coordsChoisies, setCoordsChoisies] = useState(false); // vraie position choisie par le client ?

  // Étape 4 — vérification et paiement (espèces par défaut)
  const [moyenPaiement, setMoyenPaiement] = useState('Cash'); // 'Cash' | 'TMoney' | 'Flooz'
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
  const basculerProbleme = (p) => {
    setErreur('');
    setProblemes((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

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
    if (etape === 1) {
      if (medias.enregistre) return tr('Touchez d’abord le bouton rouge pour arrêter l’enregistrement.');
      // Une case, une photo, une vidéo, la voix ou un texte : chacun suffit
      const decrit = problemes.length || description.trim() || medias.photos.length || medias.video || medias.voix;
      if (!decrit) return tr('Touchez un problème, prenez une photo ou parlez.');
    }
    if (etape === 2 && !seDeplacer && !lieu.trim()) return tr('Touchez « Chez moi » ou écrivez votre quartier.');
    if (etape === 3 && typeDemande === 'planifiee') {
      if (!heure) return tr('Touchez un moment de la journée.');
      if (new Date(`${date}T${heure}:00`).getTime() < Date.now()) return tr('Ce moment est déjà passé. Choisissez-en un autre.');
    }
    return '';
  };

  const envoyer = () => unSeul('reservation-assistant', async () => {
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
      const notes = `${problemes.join(', ')}${description.trim() ? `\n${description.trim()}` : ''}`.trim();
      // Demande décrite seulement en photo ou à la voix : l'artisan le sait
      formData.append('notes', notes || tr('Voir les photos ou la note vocale.'));
      // Coordonnées envoyées uniquement si le client a réellement indiqué sa position
      if (!seDeplacer && coordsChoisies) {
        formData.append('latitude', String(coords.lat.toFixed(6)));
        formData.append('longitude', String(coords.lng.toFixed(6)));
      }
      formData.append('moyen_paiement', moyenPaiement);
      medias.joindre(formData);

      await api.post('/reservations/reserver/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      await showAlert(
        tr('L’artisan a reçu votre demande. Vous serez prévenu dès qu’il répond. Suivez-la dans « Demandes ».'),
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
      setErreur(msg);
    } finally {
      setEnvoi(false);
    }
  });

  const suivant = () => {
    const probleme = erreurEtape();
    setErreur(probleme);
    if (probleme) return;
    if (etape < NB_ETAPES) setEtape(etape + 1);
    else envoyer();
  };

  const precedent = () => {
    setErreur('');
    if (etape > 1) setEtape(etape - 1);
    else navigation.goBack();
  };

  return {
    etape, precedent, suivant, allerA: setEtape, envoi, erreur,
    service, chargementService,
    quand, choisirQuand, typeDemande, date, setDate, heure, setHeure: (h) => { setErreur(''); setHeure(h); },
    optionsProblemes, problemes, basculerProbleme, description, setDescription,
    lieu, setLieu, precisions, setPrecisions, seDeplacer, setSeDeplacer,
    coords, choisirSurCarte, utiliserMaPosition, gpsEnCours,
    medias,
    moyenPaiement, setMoyenPaiement,
  };
}
