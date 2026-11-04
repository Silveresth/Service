/* Connexion (sans affichage) : identifiant et mot de passe, Google, empreinte digitale
   (proposée d'elle-même à l'ouverture si elle est activée sur ce téléphone). */
import { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { signInWithGoogle } from '../../../services/googleAuth';
import { appleDisponible, signInWithApple } from '../../../services/appleAuth';
import { capaciteBiometrique, compteBiometrique, connexionBiometrique } from '../../../services/biometrie';
import { tr } from '../../../i18n';

const estPrestataire = (u) => u?.type_compte === 'prestataire' || u?.is_prestataire;

export default function useConnexion(navigation, route) {
  const { login } = useAuth();
  const [identifiant, setIdentifiant] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [chargement, setChargement] = useState(false);
  const [chargementGoogle, setChargementGoogle] = useState(false);
  const [apple, setApple] = useState(false); // bouton Apple affiché (iOS)
  const [chargementApple, setChargementApple] = useState(false);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');

  // Ouverture de l'application selon le rôle du compte
  const entrer = (utilisateur) => navigation.replace('MainTabs', { screen: estPrestataire(utilisateur) ? 'DashboardTab' : 'HomeTab' });

  const connecter = async () => {
    if (!identifiant.trim() || !motDePasse) {
      setErreur(tr('Écrivez votre numéro de téléphone et votre mot de passe.'));
      return;
    }
    setErreur('');
    setChargement(true);
    try {
      const res = await api.post('/auth/login/', { username: identifiant.trim(), password: motDePasse });
      await login(res.data);
      setChargement(false);
      entrer(res.data?.user);
    } catch (err) {
      console.error('[Login] Error:', err);
      // Mauvais numéro ou mot de passe : message clair plutôt que le texte technique du serveur
      if (err.response?.status === 400) setErreur(tr('Numéro ou mot de passe incorrect. Réessayez.'));
      else setErreur(err.response ? err.response.data?.detail || tr('Erreur du serveur. Réessayez.') : tr('Pas de connexion internet.'));
      setChargement(false);
    }
  };

  /* ── Empreinte digitale ─────────────────────────────────────────────── */
  const [bioCompte, setBioCompte] = useState(null); // { nom } si activée sur ce téléphone
  const [bioCapacite, setBioCapacite] = useState(null);
  const [bioChargement, setBioChargement] = useState(false);
  const bioProposee = useRef(false);

  const connecterBiometrie = async () => {
    setErreur('');
    setBioChargement(true);
    try {
      const data = await connexionBiometrique();
      if (data.annule) return;
      await login(data);
      entrer(data?.user);
    } catch (e) {
      setErreur(e.message);
      setBioCompte(await compteBiometrique());
    } finally {
      setBioChargement(false);
    }
  };

  useEffect(() => {
    (async () => {
      const [compte, capacite] = await Promise.all([compteBiometrique(), capaciteBiometrique()]);
      setBioCompte(compte);
      setBioCapacite(capacite);
      // Proposition automatique à l'ouverture de l'écran (une seule fois)
      if (compte && capacite.disponible && !bioProposee.current && !route.params?.registered) {
        bioProposee.current = true;
        connecterBiometrie();
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- une seule fois, à l'ouverture

  /* ── Google ─────────────────────────────────────────────────────────── */
  const connecterGoogle = async () => {
    setChargementGoogle(true);
    setErreur('');
    try {
      const resultat = await signInWithGoogle();
      if (resultat.cancelled) return;
      const res = await api.post('/auth/google/', { id_token: resultat.idToken, type_compte: 'client' });
      if (!res?.data?.access) {
        setErreur(tr('Authentification Google temporairement indisponible.'));
        return;
      }
      await AsyncStorage.setItem('sm_login_method', 'google');
      await login(res.data);
      entrer(res.data?.user);
    } catch (e) {
      // Réponse du serveur, ou échec au lancement de la connexion Google sur le téléphone
      setErreur(
        e.response
          ? e.response.data?.error || tr('Impossible de se connecter avec Google.')
          : e.message || tr('Impossible de lancer la connexion Google.')
      );
    } finally {
      setChargementGoogle(false);
    }
  };

  /* ── Apple (iOS) ────────────────────────────────────────────────────── */
  useEffect(() => {
    appleDisponible().then(setApple);
  }, []);

  const connecterApple = async () => {
    setChargementApple(true);
    setErreur('');
    try {
      const resultat = await signInWithApple();
      if (resultat.cancelled) return;
      const res = await api.post('/auth/apple/', {
        identity_token: resultat.identityToken, prenom: resultat.prenom, nom: resultat.nom, type_compte: 'client',
      });
      await AsyncStorage.setItem('sm_login_method', 'apple');
      await login(res.data);
      entrer(res.data?.user);
    } catch (e) {
      setErreur(e.response ? e.response.data?.error || tr('Impossible de se connecter avec Apple.') : e.message || tr('Impossible de se connecter avec Apple.'));
    } finally {
      setChargementApple(false);
    }
  };

  const passer = async () => {
    await AsyncStorage.setItem('sm_skipped_login', 'true');
    navigation.replace('MainTabs', { screen: 'HomeTab' });
  };

  /** Après « Mot de passe oublié » : identifiant prérempli et message de réussite. */
  const apresReinitialisation = (id) => {
    setIdentifiant(id);
    setMotDePasse('');
    setErreur('');
    setSucces(tr('Mot de passe modifié. Connectez-vous avec le nouveau mot de passe.'));
  };

  // Retour de l'inscription : message de réussite, sauf si un autre message l'a remplacé
  const messageSucces = succes || (route.params?.registered ? tr('Inscription réussie ! Vous pouvez maintenant vous connecter.') : '');

  return {
    identifiant, setIdentifiant, motDePasse, setMotDePasse, chargement, erreur, setErreur, messageSucces,
    connecter, bioCompte, bioCapacite, bioChargement, connecterBiometrie,
    chargementGoogle, connecterGoogle, apple, chargementApple, connecterApple, passer, apresReinitialisation,
  };
}
