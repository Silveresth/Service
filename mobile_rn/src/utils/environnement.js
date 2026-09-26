import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * Vrai dans l'application Expo Go. Les notifications push (Android, depuis le
 * SDK 53) et la connexion Google native n'y sont pas disponibles : elles
 * nécessitent l'APK ou un « development build » (eas build --profile development).
 */
export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
