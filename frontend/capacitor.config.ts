import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.servicemarket.app',
  appName: 'ServiceMarket',
  webDir: 'build',
  plugins: {
    GoogleAuth: {
      scopes: ["profile", "email"],
      // Android OAuth 2.0 Client ID (depuis Google Cloud Console → Identifiants → Android)
      clientId: "933749606851-jhheujg0vcb1c3ean6qn6m828n025g87.apps.googleusercontent.com",
      // Web OAuth 2.0 Client ID — OBLIGATOIRE pour que le backend puisse vérifier le token
      // Doit correspondre exactement au GOOGLE_CLIENT_ID défini côté Django
      serverClientId: "933749606851-jhheujg0vcb1c3ean6qn6m828n025g87.apps.googleusercontent.com",
      forceCodeForRefreshToken: true,
      grantOfflineAccess: true
    }
  },
  android: {
    allowMixedContent: true
  }
};

export default config;
