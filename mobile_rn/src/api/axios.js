import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// URL par défaut pour la production et pour les tests
const PRODUCTION_URL = 'https://apk-back.onrender.com/api/';

// Helper pour déterminer la base URL selon la plateforme si besoin de test local
export const getBaseUrl = () => {
  // En production mobile native (Android / iOS)
  return PRODUCTION_URL;
};

// Helper for offline cache key
const getCacheKey = (config) => `sm_cache_${config.method}_${config.url}_${JSON.stringify(config.params || {})}`;

const api = axios.create({ // eslint-disable-line import/no-named-as-default-member -- usage standard d'axios
  baseURL: getBaseUrl(),
  timeout: 90000, // 90s pour le cold start de Render
  headers: {
    'Content-Type': 'application/json',
  },
});

// Jeton lu une seule fois dans le stockage puis gardé en mémoire (relu après connexion / déconnexion)
let jeton; // undefined : pas encore lu
export const oublierJeton = () => {
  jeton = undefined;
};
const lireJeton = async () => {
  if (jeton === undefined) jeton = await AsyncStorage.getItem('token');
  return jeton;
};

// Intercepteur de requête : injecte le token JWT
api.interceptors.request.use(async (config) => {
  try {
    const token = await lireJeton();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (err) {
    console.warn('[API] Error getting token from storage:', err);
  }
  return config;
}, (error) => Promise.reject(error));

// Intercepteur de réponse : gère le cache hors-ligne et les erreurs 401
api.interceptors.response.use(
  async (response) => {
    // Si la requête GET réussit, on met en cache pour le mode hors-ligne
    // (écriture en arrière-plan : l'écran reçoit les données sans attendre le stockage)
    if (response.config && response.config.method === 'get') {
      try {
        AsyncStorage.setItem(getCacheKey(response.config), JSON.stringify({ data: response.data, timestamp: Date.now() })).catch(() => {});
      } catch (e) {
        console.warn('[Offline Cache] Failed to write cache:', e);
      }
    }
    return response;
  },
  async (error) => {
    const config = error.config;
    const method = (config?.method || 'get').toLowerCase();

    // Erreur réseau ou timeout (serveur en cold start ou utilisateur hors-ligne)
    const isNetworkError = !error.response || error.code === 'ECONNABORTED' || error.message === 'Network Error';

    if (isNetworkError && config) {
      if (method === 'get') {
        const cacheKey = getCacheKey(config);
        try {
          const cached = await AsyncStorage.getItem(cacheKey);
          if (cached) {
            const parsed = JSON.parse(cached);
            console.log(`[Offline Cache] Serving fallback for ${config.url}`);
            return {
              data: parsed.data,
              status: 200,
              statusText: 'OK (Offline Cache)',
              headers: {},
              config: config,
              isOfflineCache: true
            };
          }
        } catch (e) {
          console.error('[Offline Cache] Parse error:', e);
        }
      }
    }

    // Réessayer une fois si cold start
    if (method === 'get' && isNetworkError && !config._retry) {
      config._retry = true;
      config.timeout = 90000;
      return api(config);
    }

    if (error.response?.status === 401) {
      try {
        await AsyncStorage.removeItem('token');
        oublierJeton();
        await AsyncStorage.removeItem('sm_cached_user');
      } catch {}
    }

    return Promise.reject(error);
  }
);

// Deux écrans (ou deux effets) qui demandent la même chose au même moment : une seule requête
const enCours = new Map();
const getSimple = api.get.bind(api);
api.get = (url, config = {}) => {
  if (config.signal || config.responseType) return getSimple(url, config);
  const cle = `${url}?${JSON.stringify(config.params || {})}`;
  if (!enCours.has(cle)) enCours.set(cle, getSimple(url, config).finally(() => enCours.delete(cle)));
  return enCours.get(cle);
};

export default api;
