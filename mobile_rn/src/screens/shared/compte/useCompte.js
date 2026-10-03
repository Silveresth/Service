/* Données et actions de l'écran Compte (sans affichage) : fidélité, photo de profil,
   changement de rôle, déconnexion et vérification du numéro par code. */
import { useEffect, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import api from '../../../api/axios';
import { emit } from '../../../utils/events';
import { useAuth } from '../../../context/AuthContext';
import { useNotification } from '../../../context/NotificationContext';
import { apiError } from '../../../utils/reservation';
import { tr } from '../../../i18n';

export default function useCompte(navigation) {
  const { user, logout, updateUser } = useAuth();
  const { showToast, showConfirm } = useNotification();
  const isPrestataire = user?.type_compte === 'prestataire' || user?.is_prestataire;

  const [fidelite, setFidelite] = useState(null);
  const [envoiPhoto, setEnvoiPhoto] = useState(false);
  const [telephone, setTelephone] = useState({ fenetre: null, code: '', occupe: false }); // fenetre : { destination, canal }

  // Vérification d'identité (prestataires) : statut affiché dans le Compte
  const [verification, setVerification] = useState(null);
  useEffect(() => {
    if (!isPrestataire) return;
    api
      .get('/prestataires/stats/')
      .then((res) => setVerification(res.data?.statut_verification || 'non_verifie'))
      .catch(() => {});
  }, [isPrestataire, user?.id]);

  // Points fidélité (clients uniquement)
  const estClient = user?.type_compte === 'client';
  useEffect(() => {
    if (!estClient) return;
    api
      .get('/fidelite/mes-points/')
      .then((res) => setFidelite(res.data))
      .catch(() => setFidelite(null));
  }, [user, estClient]);

  const changerPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast(tr('Permission d\'accès aux photos requise.'), 'warning');
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setEnvoiPhoto(true);
      const formData = new FormData();
      formData.append('photo_profil', {
        uri: asset.uri,
        name: asset.fileName || `profil_${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
      const upd = await api.patch('/comptes/me/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      updateUser(upd.data);
      showToast(tr('Votre photo de profil a été changée avec succès.'), 'success');
    } catch {
      showToast(tr('Impossible de mettre à jour la photo.'), 'error');
    } finally {
      setEnvoiPhoto(false);
    }
  };

  const changerRole = async () => {
    const suivant = isPrestataire ? 'client' : 'prestataire';
    const ok = await showConfirm(
      tr('Voulez-vous basculer votre profil en mode {0} ?', [suivant === 'prestataire' ? 'Artisan / Prestataire' : 'Client']),
      tr('Changement de rôle')
    );
    if (!ok) return;
    try {
      const res = await api.patch('/comptes/me/', { type_compte: suivant });
      updateUser(res.data);
      // Les écrans montés vident leurs données de l'ancien rôle
      emit('role_switched', { newRole: suivant });
      showToast(tr('Basculement réussi en mode {0}', [suivant === 'prestataire' ? 'Prestataire Partner' : 'Client Particulier']), 'success');
      // Les onglets changent avec le rôle et s'ouvrent sur Dashboard / Accueil
      navigation.navigate('MainTabs');
    } catch {
      showToast(tr('Impossible de changer de mode.'), 'error');
    }
  };

  const deconnecter = async () => {
    const ok = await showConfirm(tr('Voulez-vous vraiment vous déconnecter de votre compte ?'), tr('Déconnexion'));
    if (!ok) return;
    await logout();
    navigation.replace('Login');
  };

  // Compte supprimé sur le serveur : sortie immédiate, sans nouvelle confirmation
  const apresSuppression = async () => {
    await logout();
    navigation.replace('Login');
  };

  // Vérification du numéro de téléphone par code
  const majTelephone = (champs) => setTelephone((p) => ({ ...p, ...champs }));

  const envoyerCodeTelephone = async () => {
    majTelephone({ occupe: true });
    try {
      const res = await api.post('/comptes/envoyer-code/', { objet: 'telephone' });
      majTelephone({ code: '', fenetre: res.data });
    } catch (e) {
      showToast(apiError(e, tr('Impossible d\'envoyer le code.')), 'error');
    } finally {
      majTelephone({ occupe: false });
    }
  };

  const validerCodeTelephone = async () => {
    const code = telephone.code.trim();
    if (!/^\d{6}$/.test(code)) {
      showToast(tr('Saisissez le code à 6 chiffres reçu.'), 'warning');
      return;
    }
    majTelephone({ occupe: true });
    try {
      await api.post('/comptes/verifier-telephone/', { code });
      updateUser({ telephone_verifie: true });
      majTelephone({ fenetre: null });
      showToast(tr('Numéro de téléphone vérifié.'), 'success');
    } catch (e) {
      showToast(apiError(e, tr('Code incorrect.')), 'error');
    } finally {
      majTelephone({ occupe: false });
    }
  };

  return {
    user, isPrestataire,
    verification: isPrestataire ? verification : null, setVerification,
    fidelite: estClient ? fidelite : null,
    envoiPhoto, changerPhoto, changerRole, deconnecter, apresSuppression,
    telephone: {
      ...telephone,
      setCode: (code) => majTelephone({ code }),
      fermer: () => majTelephone({ fenetre: null }),
      envoyer: envoyerCodeTelephone,
      valider: validerCodeTelephone,
    },
  };
}
