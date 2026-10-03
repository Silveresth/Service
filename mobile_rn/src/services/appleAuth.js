/* « Se connecter avec Apple » (iOS uniquement) : exigé par l'App Store dès qu'une connexion
   Google est proposée. Le jeton d'identité d'Apple est vérifié par le serveur (/auth/apple/). */
import { Platform } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';

/** Vrai si l'appareil propose « Se connecter avec Apple » (iPhone / iPad iOS 13+). */
export async function appleDisponible() {
  if (Platform.OS !== 'ios') return false;
  return AppleAuthentication.isAvailableAsync().catch(() => false);
}

/** { cancelled: true } ou { identityToken, prenom, nom } (nom donné par Apple à la 1re connexion seulement). */
export async function signInWithApple() {
  try {
    const r = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    return { identityToken: r.identityToken, prenom: r.fullName?.givenName || '', nom: r.fullName?.familyName || '' };
  } catch (e) {
    if (e?.code === 'ERR_REQUEST_CANCELED') return { cancelled: true };
    throw e;
  }
}
