/* Jetons de connexion (JWT d'accès et de rafraîchissement) dans le trousseau chiffré du
   téléphone (iOS Keychain / Android Keystore via expo-secure-store), jamais en clair dans
   AsyncStorage : celui-ci n'est pas chiffré et part dans les sauvegardes Android.
   Les installations existantes sont migrées à la première lecture.
   Aperçu web (développement uniquement) : pas de trousseau dans un navigateur, les jetons
   vont dans le stockage du navigateur. */
import { Platform } from 'react-native';
import * as ExpoSecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SecureStore =
  Platform.OS === 'web'
    ? {
        getItemAsync: (cle) => AsyncStorage.getItem(`sm_web_${cle}`),
        setItemAsync: (cle, valeur) => AsyncStorage.setItem(`sm_web_${cle}`, valeur),
        deleteItemAsync: (cle) => AsyncStorage.removeItem(`sm_web_${cle}`),
      }
    : ExpoSecureStore;

export const JETON = 'token';
export const JETON_RAFRAICHISSEMENT = 'refresh_token';

export async function lireJetonStocke(cle = JETON) {
  let valeur = await SecureStore.getItemAsync(cle).catch(() => null);
  if (!valeur) {
    const ancien = await AsyncStorage.getItem(cle).catch(() => null);
    if (ancien) {
      await SecureStore.setItemAsync(cle, ancien).catch(() => {});
      await AsyncStorage.removeItem(cle).catch(() => {});
      valeur = ancien;
    }
  }
  return valeur;
}

export const ecrireJetonStocke = (cle, valeur) => SecureStore.setItemAsync(cle, valeur);

export async function effacerJetonsStockes() {
  for (const cle of [JETON, JETON_RAFRAICHISSEMENT]) {
    await SecureStore.deleteItemAsync(cle).catch(() => {});
    await AsyncStorage.removeItem(cle).catch(() => {});
  }
}
