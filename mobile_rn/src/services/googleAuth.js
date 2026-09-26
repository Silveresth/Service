import { isExpoGo } from '../utils/environnement';

// Module natif absent d'Expo Go : chargé seulement dans l'APK / development build
const google = () => (isExpoGo ? null : require('@react-native-google-signin/google-signin'));

// Client ID OAuth « Web » du projet Firebase servicemarket-011 : le jeton
// d'identité (idToken) est émis pour cette audience, vérifiée par le backend.
// Le client Android (package tg.servicemarket.app + empreinte SHA-1 de la clé
// de signature) doit être déclaré dans la console Google Cloud du même projet.
const WEB_CLIENT_ID = '1011767823412-9bp177ucmrk0atmoqq200o592p3n0cga.apps.googleusercontent.com';

let configured = false;
function ensureConfigured() {
  const g = google();
  if (!g) throw new Error('La connexion Google n’est pas disponible dans Expo Go : utilisez l’APK.');
  if (!configured) {
    g.GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
    configured = true;
  }
  return g;
}

/**
 * Ouvre le sélecteur de compte Google natif.
 * Retourne { idToken } en cas de succès, { cancelled: true } si l'utilisateur
 * annule, ou lève une Error avec un message lisible.
 */
export async function signInWithGoogle() {
  const { GoogleSignin, statusCodes, isSuccessResponse, isErrorWithCode } = ensureConfigured();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Toujours proposer le choix du compte (et non reconnecter le dernier)
    await GoogleSignin.signOut().catch(() => {});
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return { cancelled: true };
    const idToken = response.data?.idToken;
    if (!idToken) throw new Error("Google n'a pas renvoyé de jeton d'identité.");
    return { idToken };
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return { cancelled: true };
      if (error.code === statusCodes.IN_PROGRESS) return { cancelled: true };
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Les services Google Play sont indisponibles sur cet appareil.');
      }
      // Code 10 = DEVELOPER_ERROR : empreinte SHA-1 de la clé de signature non déclarée
      // pour tg.servicemarket.app dans le projet Firebase servicemarket-011.
      if (String(error.code) === '10' || /DEVELOPER_ERROR/i.test(error.message || '')) {
        throw new Error(
          "Connexion Google non configurée pour cette version de l'application (empreinte SHA-1 manquante dans Firebase)."
        );
      }
    }
    throw new Error(error?.message || 'Connexion Google impossible.');
  }
}

export async function signOutGoogle() {
  if (isExpoGo) return;
  try {
    const { GoogleSignin } = ensureConfigured();
    await GoogleSignin.signOut();
  } catch (e) {}
}
