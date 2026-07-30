import axios from 'axios';

// Detect Android Emulator / Device or local host, or production backend
const getBaseUrl = () => {
  if (process.env.REACT_APP_API_URL) {
    return `${process.env.REACT_APP_API_URL.replace(/\/$/, '')}/api/`;
  }
  // Si on est sur un appareil mobile natif (Capacitor), on ne peut pas utiliser localhost.
  // On force l'URL de Render directement.
  const isNative = window.location.protocol === 'capacitor:' || window.location.hostname === 'localhost' && window.location.port === '';
  if (isNative) {
    return 'https://apk-back.onrender.com/api/';
  }

  // Hostname check (pour développement web sur navigateur uniquement)
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1') {
    return 'http://localhost:8000/api/';
  }
  // Local network PC IP detection
  if (host === '192.168.100.62') {
    return 'http://192.168.100.62:8000/api/';
  }
  // Android emulator local network fallback
  if (host.startsWith('10.0.2.')) {
    return 'http://10.0.2.2:8000/api/';
  }
  // Ngrok detection
  if (host.includes('ngrok-free.dev') || host.includes('ngrok-free.app')) {
    return `https://${host}/api/`;
  }
  // Default production server
  return 'https://apk-back.onrender.com/api/';
};

// Helper for offline caching
const getCacheKey = (config) => `sm_cache_${config.method}_${config.url}_${JSON.stringify(config.params || {})}`;

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 90000, // 90s pour le cold start de Render
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

// Global response interceptor for server errors, 401 handling, and offline cache fallbacks
api.interceptors.response.use(
  response => {
    // If request was successful and it was a GET, cache it locally for offline usage
    if (response.config && response.config.method === 'get') {
      try {
        localStorage.setItem(getCacheKey(response.config), JSON.stringify({
          data: response.data,
          timestamp: Date.now()
        }));
      } catch (e) {
        console.warn('[Offline Cache] Failed to write cache:', e);
      }
    }
    return response;
  },
  async error => {
    const config = error.config;
    const method = (config?.method || 'get').toLowerCase();

    // Check if it is a network/timeout error (user is offline or server unreachable)
    const isNetworkError = !error.response || error.code === 'ECONNABORTED' || error.message === 'Network Error';

    if (isNetworkError && config) {
      if (method === 'get') {
        // Retrieve cached data for GET requests
        const cacheKey = getCacheKey(config);
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            console.log(`[Offline Cache] Serving fallback for ${config.url}`, parsed.data);
            // Simulate a successful axios response
            return {
              data: parsed.data,
              status: 200,
              statusText: 'OK (Offline Cache)',
              headers: {},
              config: config,
              isOfflineCache: true
            };
          } catch (e) {
            console.error('[Offline Cache] Parse error:', e);
          }
        }
      } else {
        // Queue state mutation requests (POST/PUT/DELETE) for when connection is restored
        // Note: For sensitive requests like booking, we notify the page which lets the user know
        // their draft is saved. Let's queue general updates (e.g. favoris)
        if (config.url?.includes('/favoris/')) {
          const queue = JSON.parse(localStorage.getItem('sm_offline_queue') || '[]');
          queue.push({
            url: config.url,
            method: config.method,
            data: config.data,
            headers: { Authorization: config.headers.Authorization }
          });
          localStorage.setItem('sm_offline_queue', JSON.stringify(queue));
          console.log('[Offline Queue] Queued mutation for sync:', config.url);
        }
      }
    }

    // Retry once if timeout or network error (for cold start Render) on online mode
    if (method === 'get' && isNetworkError && !config._retry) {
      config._retry = true;
      config.timeout = 90000;
      return api(config);
    }

    if (error.response?.status === 401) {
      localStorage.removeItem('token');
    }

    return Promise.reject(error);
  }
);

export default api;