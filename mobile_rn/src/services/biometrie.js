import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../api/axios';
import { isExpoGo } from '../utils/environnement';

import { tr } from '../i18n';
/**
 * Connexion par empreinte digitale (ou reconnaissance faciale).
 * L'empreinte ne quitte jamais le téléphone : Android / iOS vérifient l'utilisateur,
 * puis l'app utilise une clé de connexion dédiée, chiffrée dans le coffre du
 * téléphone (Keystore / Keychain), à usage unique et révocable côté serveur.
 */
const CLE = 'sm_bio_cle';
const INFO = 'sm_bio_compte'; // nom affiché sur l'écran de connexion (non secret)

export async function capaciteBiometrique() {
  if (isExpoGo) return { disponible: false, raison: 'Indisponible dans Expo Go : utilisez l’APK.' };
  try {
    const materiel = await LocalAuthentication.hasHardwareAsync();
    if (!materiel) return { disponible: false, raison: 'Ce téléphone n’a pas de capteur biométrique.' };
    const enregistree = await LocalAuthentication.isEnrolledAsync();
    if (!enregistree) {
      return { disponible: false, raison: 'Aucune empreinte enregistrée dans les réglages du téléphone.' };
    }
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const empreinte = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const visage = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    return {
      disponible: true,
      libelle: empreinte || !visage ? tr('empreinte digitale') : tr('reconnaissance faciale'),
      icone: empreinte || !visage ? 'finger-print' : 'scan-outline',
    };
  } catch {
    return { disponible: false, raison: 'Biométrie indisponible.' };
  }
}

async function verifierUtilisateur(message) {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: message,
    cancelLabel: 'Annuler',
    disableDeviceFallback: false, // code / schéma du téléphone accepté en secours
  });
  return res.success;
}

/** Compte enregistré pour la connexion biométrique sur ce téléphone (ou null). */
export async function compteBiometrique() {
  try {
    const info = await AsyncStorage.getItem(INFO);
    if (!info) return null;
    const cle = await SecureStore.getItemAsync(CLE);
    return cle ? JSON.parse(info) : null;
  } catch {
    return null;
  }
}

export async function activerBiometrie(user) {
  const ok = await verifierUtilisateur('Confirmez votre identité pour activer la connexion biométrique');
  if (!ok) return { ok: false };
  const ancienne = await SecureStore.getItemAsync(CLE).catch(() => null);
  const res = await api.post('/auth/biometrie/activer/', ancienne ? { ancienne_cle: ancienne } : {});
  await SecureStore.setItemAsync(CLE, res.data.cle);
  await AsyncStorage.setItem(
    INFO,
    JSON.stringify({ id: user.id, nom: user.first_name || user.username, username: user.username })
  );
  return { ok: true };
}

export async function desactiverBiometrie() {
  const cle = await SecureStore.getItemAsync(CLE).catch(() => null);
  if (cle) await api.post('/auth/biometrie/desactiver/', { cle }).catch(() => {});
  await SecureStore.deleteItemAsync(CLE).catch(() => {});
  await AsyncStorage.removeItem(INFO).catch(() => {});
}

/**
 * Connexion : vérification biométrique, puis échange de la clé contre une session.
 * Retourne les données de connexion ({access, refresh, user}), { annule: true },
 * ou lève une erreur lisible.
 */
export async function connexionBiometrique() {
  const cle = await SecureStore.getItemAsync(CLE);
  if (!cle) throw new Error('Connexion biométrique non activée sur ce téléphone.');
  const ok = await verifierUtilisateur('Connexion à Service Market');
  if (!ok) return { annule: true };
  try {
    const res = await api.post('/auth/biometrie/connexion/', { cle });
    await SecureStore.setItemAsync(CLE, res.data.cle); // nouvelle clé (usage unique)
    return res.data;
  } catch (e) {
    if (e.response?.status === 401) {
      // Clé expirée ou révoquée (mot de passe réinitialisé, désactivation…)
      await SecureStore.deleteItemAsync(CLE).catch(() => {});
      await AsyncStorage.removeItem(INFO).catch(() => {});
    }
    throw new Error(e.response?.data?.error || 'Connexion impossible. Vérifiez votre connexion internet.');
  }
}
