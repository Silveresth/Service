/* Inscription (sans affichage), réduite à l'essentiel en 2 étapes :
   1. « Vous êtes ? » (client ou artisan) ;
   2. nom, téléphone, mot de passe (+ métier pour l'artisan, email facultatif).
   L'identifiant est créé par le serveur : on se connecte ensuite avec son numéro. */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { signInWithGoogle } from '../../../services/googleAuth';
import { tr } from '../../../i18n';

export const NB_ETAPES = 2;

const FORMULAIRE_VIDE = { nom: '', telephone: '', password: '', email: '', specialite: '' };

/** « Koffi Mensah » → prénom « Koffi », nom « Mensah » (un seul mot : prénom seul). */
const separerNom = (texte) => {
  const mots = texte.trim().split(/\s+/);
  return { first_name: mots[0] || '', last_name: mots.slice(1).join(' ') };
};

export default function useInscription(navigation, route) {
  const { login } = useAuth();
  const [etape, setEtape] = useState(route.params?.role ? 2 : 1);
  const [typeCompte, setTypeCompte] = useState(route.params?.role || 'client');
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(FORMULAIRE_VIDE);
  const [chargement, setChargement] = useState(false);
  const [chargementGoogle, setChargementGoogle] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    api
      .get('/categories/')
      .then((res) => Array.isArray(res.data) && setCategories(res.data))
      .catch((err) => console.warn('[Register] Categories fetch:', err));
  }, []);

  const maj = (champ) => (valeur) => {
    setErreur('');
    setForm((f) => ({ ...f, [champ]: valeur }));
  };

  /** Étape 1 : un appui sur « client » ou « artisan » passe directement à la suite. */
  const choisirProfil = (type) => {
    setTypeCompte(type);
    setErreur('');
    setEtape(2);
  };

  // Connexion automatique juste après l'inscription (avec le numéro de téléphone)
  const terminer = async () => {
    const res = await api.post('/auth/login/', { username: form.telephone.trim(), password: form.password });
    await login(res.data);
    if (typeCompte === 'prestataire') {
      // Le prestataire complète d'abord son atelier (localisation GPS)
      navigation.reset({ index: 1, routes: [{ name: 'MainTabs' }, { name: 'MonAtelier', params: { fromRegister: true } }] });
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    }
  };

  /** Message d'erreur des vérifications locales, ou ''. */
  const erreurLocale = () => {
    if (!form.nom.trim()) return tr('Écrivez votre nom.');
    if (form.telephone.replace(/\D/g, '').length < 8) return tr('Le numéro de téléphone doit avoir au moins 8 chiffres.');
    if (typeCompte === 'prestataire' && !form.specialite) return tr('Touchez votre métier.');
    if (!form.password || form.password.length < 8) return tr('Le mot de passe doit avoir au moins 8 caractères.');
    if (/^\d+$/.test(form.password)) return tr('Le mot de passe doit contenir au moins une lettre.');
    if (form.email.trim() && !/\S+@\S+\.\S+/.test(form.email)) return tr('L’adresse email n’est pas correcte.');
    return '';
  };

  const envoyer = async () => {
    const locale = erreurLocale();
    setErreur(locale);
    if (locale) return;
    setChargement(true);
    try {
      const donnees = {
        ...separerNom(form.nom),
        telephone: form.telephone.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        type_compte: typeCompte,
      };
      // Le serveur attend « specialite » en texte : le nom de la catégorie choisie
      if (typeCompte === 'prestataire') {
        const cat = categories.find((c) => String(c.id) === String(form.specialite));
        donnees.specialite = cat?.nom || String(form.specialite);
      }
      await api.post('/auth/register/', donnees);
      try {
        await terminer();
      } catch {
        navigation.navigate('Login', { registered: true });
      }
    } catch (err) {
      console.error('[Register] Error:', err?.response?.data || err?.message);
      // Hors erreur de validation (400), le compte a pu être créé malgré un délai dépassé : on tente la connexion
      if (err.response?.status !== 400) {
        try {
          await terminer();
          return;
        } catch {
          // on affiche l'erreur d'origine
        }
      }
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        const message =
          data.detail ||
          data.message ||
          data.non_field_errors?.[0] ||
          data.telephone?.[0] ||
          data.password?.[0] ||
          data.email?.[0] ||
          data.first_name?.[0] ||
          data.specialite?.[0] ||
          Object.values(data).flat()[0] ||
          tr('Erreur lors de l\'inscription. Veuillez réessayer.');
        setErreur(String(message));
      } else {
        setErreur(tr('Erreur lors de l\'inscription. Vérifiez votre connexion et réessayez.'));
      }
    } finally {
      setChargement(false);
    }
  };

  const precedent = () => {
    setErreur('');
    if (etape > 1) setEtape(etape - 1);
    else navigation.goBack();
  };

  const inscrireGoogle = async () => {
    setChargementGoogle(true);
    setErreur('');
    try {
      const resultat = await signInWithGoogle();
      if (resultat.cancelled) return;
      const res = await api.post('/auth/google/', { id_token: resultat.idToken, type_compte: typeCompte });
      if (!res?.data?.access) {
        setErreur(tr('Inscription Google temporairement indisponible.'));
        return;
      }
      await AsyncStorage.setItem('sm_login_method', 'google');
      await login(res.data);
      const prestataire = res.data?.user?.type_compte === 'prestataire' || res.data?.user?.is_prestataire;
      navigation.replace('MainTabs', { screen: prestataire ? 'DashboardTab' : 'HomeTab' });
    } catch (e) {
      // Réponse du serveur, ou échec au lancement de la connexion Google sur le téléphone
      setErreur(
        e.response
          ? e.response.data?.error || tr('Impossible de s\'inscrire avec Google.')
          : e.message || tr('Impossible de lancer la connexion Google.')
      );
    } finally {
      setChargementGoogle(false);
    }
  };

  return {
    etape, typeCompte, choisirProfil, categories, form, maj,
    chargement, chargementGoogle, erreur, envoyer, precedent, inscrireGoogle,
  };
}
