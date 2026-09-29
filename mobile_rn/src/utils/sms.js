import { Linking, Platform } from 'react-native';

/** Numéro qui reçoit les demandes par SMS (webhook /api/sms/entrant/). Vide = fonction masquée. */
export const NUMERO_SMS = process.env.EXPO_PUBLIC_SMS_NUMERO || '';

/** Ouvre l'application SMS du téléphone avec le message prérempli. */
export function ouvrirSms(texte) {
  if (!NUMERO_SMS) return;
  const separateur = Platform.OS === 'ios' ? '&' : '?';
  Linking.openURL(`sms:${NUMERO_SMS}${separateur}body=${encodeURIComponent(texte)}`).catch(() => {});
}
