/* Inscription (sans affichage) : 4 étapes (profil, identité, coordonnées, sécurité),
   vérification de disponibilité par le serveur, envoi puis connexion automatique, Google. */
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../../../api/axios';
import { useAuth } from '../../../context/AuthContext';
import { signInWithGoogle } from '../../../services/googleAuth';
import { tr } from '../../../i18n';

export const NB_ETAPES = 4;

const FORMULAIRE_VIDE = { prenom: '', nom: '', username: '', email: '', telephone: '', adresse: '', specialite: '', password: '', confirm_password: '' };
const simplifier = (texte) => texte.trim().toLowerCase().replace(/[^a-z0-9]/g, '');

// Vérification serveur de disponibilité (username / email / téléphone).
// En cas d'erreur réseau on ne bloque pas : le serveur revalide à l'inscription.
const verifierDisponible = async (field, value) => {
  try {
    const res = await api.post('/auth/validate_field/', { field, value: value.trim() });
    return res.data?.valid ? null : res.data?.error || tr('Valeur déjà utilisée.');
  } catch {
    return null;
  }
};

export default function useInscription(navigation, route) {
  const { login } = useAuth();
  const [etape, setEtape] = useState(1);
  const [typeCompte, setTypeCompte] = useState(route.params?.role || 'client');
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(FORMULAIRE_VIDE);
  const [chargement, setChargement] = useState(false);
  const [chargementGoogle, setChargementGoogle] = useState(false);
  const [erreur, setErreur] = useState('');

  useEffect(() => {
    api
      .get('/categories/')
      .then((res) => {
        if (!Array.isArray(res.data)) return;
        setCategories(res.data);
        // Première spécialité choisie par défaut
        if (res.data.length > 0) setForm((f) => (f.specialite ? f : { ...f, specialite: String(res.data[0].id) }));
      })
      .catch((err) => console.warn('[Register] Categories fetch:', err));
  }, []);

  const maj = (champ) => (valeur) => setForm((f) => ({ ...f, [champ]: valeur }));

  // Prénom / nom : le nom d'utilisateur est proposé automatiquement
  const majNom = (champ) => (valeur) =>
    setForm((prec) => {
      const suivant = { ...prec, [champ]: valeur };
      const p = simplifier(suivant.prenom);
      const n = simplifier(suivant.nom);
      if (p || n) suivant.username = `${p}${n}`.substring(0, 20);
      return suivant;
    });

  // Connexion automatique juste après l'inscription
  const terminer = async (username) => {
    const res = await api.post('/auth/login/', { username, password: form.password });
    await login(res.data);
    if (typeCompte === 'prestataire') {
      // Le prestataire complète d'abord son atelier (localisation GPS)
      navigation.reset({ index: 1, routes: [{ name: 'MainTabs' }, { name: 'MonAtelier', params: { fromRegister: true } }] });
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
    }
  };

  const envoyer = async () => {
    setErreur('');
    setChargement(true);
    const username = form.username.trim().substring(0, 30);
    try {
      const donnees = {
        username,
        first_name: form.prenom.trim(),
        last_name: form.nom.trim(),
        email: form.email.trim().toLowerCase(),
        telephone: form.telephone.trim(),
        adresse: form.adresse.trim(),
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
        await terminer(username);
      } catch {
        navigation.navigate('Login', { registered: true });
      }
    } catch (err) {
      console.error('[Register] Error:', err?.response?.data || err?.message);
      // Hors erreur de validation (400), le compte a pu être créé malgré un délai dépassé : on tente la connexion
      if (err.response?.status !== 400) {
        try {
          await terminer(username);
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
          data.username?.[0] ||
          data.email?.[0] ||
          data.telephone?.[0] ||
          data.password?.[0] ||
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

  /** Message d'erreur de l'étape (vérifications locales), ou ''. */
  const erreurLocale = () => {
    if (etape === 1 && !typeCompte) return tr('Veuillez choisir un type de profil.');
    if (etape === 2) {
      if (!form.prenom.trim()) return tr('Le prénom est obligatoire.');
      if (!form.nom.trim()) return tr('Le nom de famille est obligatoire.');
      if (!form.username.trim()) return tr('Le nom d\'utilisateur est obligatoire.');
    }
    if (etape === 3) {
      if (!form.email.trim()) return tr('L\'adresse email est obligatoire.');
      if (!/\S+@\S+\.\S+/.test(form.email)) return tr('Format de l\'adresse email invalide.');
      if (!form.telephone.trim()) return tr('Le numéro de téléphone est obligatoire.');
      if (form.telephone.replace(/\D/g, '').length < 8) return tr('Le numéro de téléphone doit contenir au moins 8 chiffres.');
      if (!form.adresse.trim()) return tr('L\'adresse / quartier est obligatoire.');
      if (typeCompte === 'prestataire' && !form.specialite) return tr('Veuillez sélectionner une spécialité.');
    }
    if (etape === 4) {
      if (!form.password || form.password.length < 8) return tr('Le mot de passe doit contenir au moins 8 caractères.');
      if (/^\d+$/.test(form.password)) return tr('Le mot de passe ne peut pas être composé uniquement de chiffres.');
      if (form.password !== form.confirm_password) return tr('Les mots de passe ne correspondent pas.');
    }
    return '';
  };

  const suivant = async () => {
    const locale = erreurLocale();
    setErreur(locale);
    if (locale) return;
    if (etape === 4) {
      envoyer();
      return;
    }
    // Disponibilité côté serveur : identifiant (étape 2), email puis téléphone (étape 3)
    if (etape === 2 || etape === 3) {
      setChargement(true);
      let probleme = null;
      if (etape === 2) probleme = await verifierDisponible('username', form.username);
      else probleme = (await verifierDisponible('email', form.email)) || (await verifierDisponible('telephone', form.telephone));
      setChargement(false);
      if (probleme) {
        setErreur(probleme);
        return;
      }
    }
    setEtape(etape + 1);
  };

  const precedent = () => (etape > 1 ? setEtape(etape - 1) : navigation.goBack());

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
    etape, typeCompte, setTypeCompte, categories, form, maj, majNom,
    chargement, chargementGoogle, erreur, suivant, precedent, inscrireGoogle,
  };
}
