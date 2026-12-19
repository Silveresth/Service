/* Données et actions d'une conversation ouverte : messages, rafraîchissement,
   envoi (texte, photo, vidéo, note vocale), réponse, copie et suppression.
   Le composant qui l'utilise est monté à neuf pour chaque conversation. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import api from '../../../api/axios';
import { on, etatTempsReel } from '../../../utils/events';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { mettreEnAttente, erreurReseau } from '../../../services/fileAttente';
import { apiError, extractList } from '../../../utils/reservation';
import { tr } from '../../../i18n';
import { apercuMessage, envoyeIlYaMoinsDUneHeure, idTemporaire, nomFichier } from './outils';

export default function useConversation(reservation) {
  const { user } = useAuth();
  const { showToast, showConfirm } = useNotification();
  const url = `/reservations/${reservation.id}/messages/`;

  const [messages, setMessages] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [reponseA, setReponseA] = useState(null); // message auquel on répond
  const dernierIdRef = useRef(null);
  const envoiRef = useRef(false); // verrou immédiat contre le double appui sur « Envoyer »

  const estAMoi = useCallback((m) => (m.sender?.id ?? m.sender_id) === user?.id, [user?.id]);

  // initial = true → erreurs affichées ; complet = true → resynchronisation totale (lu, supprimés)
  const recuperer = useCallback(
    async (initial = false, complet = false) => {
      try {
        // Rafraîchissement : uniquement les messages plus récents que le dernier reçu
        const dernierId = initial || complet ? null : dernierIdRef.current;
        const res = await api.get(url, { params: dernierId ? { apres: dernierId } : {} });
        const data = extractList(res.data);
        setMessages((prev) => {
          const confirmes = dernierId ? prev.filter((m) => !m._pending) : [];
          const connus = new Set(confirmes.map((m) => m.id));
          const fusion = [...confirmes, ...data.filter((m) => !connus.has(m.id))];
          dernierIdRef.current = fusion.reduce((max, m) => (typeof m.id === 'number' && m.id > max ? m.id : max), 0) || null;
          // Conserver les messages locaux encore en cours d'envoi
          return [...fusion, ...prev.filter((m) => m._pending)];
        });
      } catch (err) {
        if (initial) setErreur(apiError(err, tr('Impossible de charger les messages.')));
      } finally {
        if (initial) setChargement(false);
      }
    },
    [url]
  );

  // Premier chargement. Les nouveaux messages arrivent en temps réel (WebSocket) ; en secours,
  // relecture toutes les 5 s si le temps réel est coupé, toutes les 20 s sinon (serveur ménagé) ;
  // resynchronisation complète (lu / supprimé) toutes les 30 s, ou 60 s avec le temps réel.
  useEffect(() => {
    recuperer(true);
    let tour = 0;
    const minuteur = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      tour += 1;
      if (etatTempsReel.connecte && tour % 4 !== 0) return;
      recuperer(false, tour % (etatTempsReel.connecte ? 12 : 6) === 0);
    }, 5000);
    return () => clearInterval(minuteur);
  }, [recuperer]);

  // Temps réel : nouveau message (notification de chat) ou reconnexion après une coupure
  useEffect(
    () =>
      on('ws_message', (data) => {
        if (data?.type === 'notification' && data.notif_type === 'chat') recuperer(false);
        else if (data?.type === 'ws_reconnecte') recuperer(false, true);
        // Statut de CETTE réservation changé (chat fermé, mission terminée…) : messages relus
        else if (data?.type === 'reservation_status_update' && Number(data.reservation_id) === reservation.id) recuperer(false, true);
      }),
    [recuperer, reservation.id]
  );

  // Message parti depuis la file hors connexion : remplacer la bulle locale par le vrai message
  useEffect(
    () =>
      on('file_attente_envoye', ({ element, reponse }) => {
        if (element?.type !== 'message') return;
        setMessages((prev) => {
          const sans = prev.filter((m) => m.id !== element.cle && m.id !== reponse?.id);
          return reponse?.id && element.url === url ? [...sans, reponse] : sans;
        });
      }),
    [url]
  );

  const apercuReponse = (m) =>
    m
      ? {
          id: m.id,
          sender_id: m.sender?.id,
          sender_nom: estAMoi(m) ? tr('Vous') : m.sender?.first_name || m.sender?.username || '',
          apercu: apercuMessage(m),
        }
      : null;

  /** Ajoute la bulle locale « en cours d'envoi » et renvoie son identifiant. */
  const bulleLocale = (champs, cible) => {
    const tempId = idTemporaire();
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        sender: { id: user?.id, username: user?.username },
        date_envoi: new Date().toISOString(),
        reponse_a: apercuReponse(cible),
        _pending: true,
        ...champs,
      },
    ]);
    return tempId;
  };
  const remplacerBulle = (tempId, recu) =>
    setMessages((prev) => prev.filter((m) => m.id !== recu?.id).map((m) => (m.id === tempId ? recu : m)));
  const retirerBulle = (tempId) => setMessages((prev) => prev.filter((m) => m.id !== tempId));

  const envoyerTexte = async () => {
    const contenu = texte.trim();
    if (!contenu || envoi || envoiRef.current) return;
    envoiRef.current = true;
    const cible = reponseA;
    setTexte('');
    setReponseA(null);
    setEnvoi(true);
    const tempId = bulleLocale({ contenu }, cible);
    const donnees = { contenu, ...(cible ? { reply_to: cible.id } : {}) };
    try {
      const res = await api.post(url, donnees);
      remplacerBulle(tempId, res.data);
    } catch (err) {
      if (erreurReseau(err)) {
        // Hors connexion : le message partira tout seul au retour du réseau
        await mettreEnAttente({ type: 'message', url, donnees, cle: tempId });
        setMessages((prev) => prev.map((m) => (m.id === tempId ? { ...m, _enAttente: true } : m)));
        showToast(tr('Pas de réseau : le message sera envoyé dès le retour de la connexion.'), 'info');
        return;
      }
      retirerBulle(tempId);
      setTexte(contenu);
      setReponseA(cible);
      setErreur(apiError(err, tr('Erreur lors de l\'envoi.')));
    } finally {
      envoiRef.current = false;
      setEnvoi(false);
    }
  };

  /** media : { uri, field ('image' | 'audio'), name, type } */
  const envoyerMedia = async ({ uri, field, name, type }) => {
    if (envoi || envoiRef.current) return;
    envoiRef.current = true;
    const cible = reponseA;
    setReponseA(null);
    setEnvoi(true);
    const champs = field === 'audio' ? { audio_url: uri } : { image_url: uri, _isVideo: type?.startsWith('video') };
    const tempId = bulleLocale({ contenu: '', ...champs }, cible);
    try {
      const formData = new FormData();
      formData.append(field, { uri, name, type });
      formData.append('contenu', '');
      if (cible) formData.append('reply_to', String(cible.id));
      const res = await api.post(url, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      remplacerBulle(tempId, res.data);
    } catch (err) {
      retirerBulle(tempId);
      setErreur(apiError(err, tr('Erreur lors de l\'envoi du fichier.')));
    } finally {
      envoiRef.current = false;
      setEnvoi(false);
    }
  };

  // Comme la version web : photo ET vidéo passent par le champ « image »
  const envoyerFichierChoisi = (asset) => {
    const video = asset.type === 'video';
    const ext = (asset.fileName?.split('.').pop() || (video ? 'mp4' : 'jpg')).toLowerCase();
    envoyerMedia({
      uri: asset.uri,
      field: 'image',
      name: asset.fileName || nomFichier(video ? 'video' : 'photo', ext),
      type: asset.mimeType || (video ? 'video/mp4' : 'image/jpeg'),
    });
  };

  const ouvrirCamera = async (mode) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setErreur(tr('Impossible d\'accéder à la caméra : permission refusée.'));
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: mode === 'video' ? ['videos'] : ['images'],
        quality: 0.85,
        videoMaxDuration: 60,
      });
      if (!result.canceled && result.assets?.[0]) envoyerFichierChoisi(result.assets[0]);
    } catch {
      setErreur(tr('Impossible d\'accéder à la caméra.'));
    }
  };

  const ouvrirGalerie = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Permission d\'accès aux photos requise.'), 'warning');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.85 });
      if (!result.canceled && result.assets?.[0]) envoyerFichierChoisi(result.assets[0]);
    } catch {
      showToast(tr('Erreur lors de la sélection du média.'), 'error');
    }
  };

  /** Suppression possible : mon message, envoyé il y a moins d'une heure. */
  const peutSupprimer = (m) => !!m && estAMoi(m) && !m._pending && !m.supprime && envoyeIlYaMoinsDUneHeure(m.date_envoi);

  /** Signalement possible : message reçu et encore affiché. */
  const peutSignaler = (m) => !!m && !estAMoi(m) && !m._pending && !m.supprime;

  const copier = async (m) => {
    if (!m?.contenu) return;
    await Clipboard.setStringAsync(m.contenu);
    showToast(tr('Message copié.'), 'success');
  };

  const supprimer = async (m) => {
    if (!(await showConfirm(tr('Supprimer ce message pour tout le monde ?'), tr('Supprimer')))) return;
    try {
      await api.post(`${url}supprimer/`, { message_id: m.id });
      setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, supprime: true, contenu: '', image_url: null, audio_url: null } : x)));
    } catch (err) {
      showToast(apiError(err, tr('Suppression impossible.')), 'error');
    }
  };

  return {
    messages, chargement, erreur, setErreur,
    texte, setTexte, envoi, reponseA, setReponseA,
    estAMoi, envoyerTexte, envoyerMedia, ouvrirCamera, ouvrirGalerie,
    peutSupprimer, peutSignaler, copier, supprimer,
  };
}
