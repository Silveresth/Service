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

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 90000, // 90s pour le cold start de Render
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  // Align to same token name as Web ('token')
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

// Global response interceptor for server errors and 401 handling
api.interceptors.response.use(
  response => response,
  async error => {
    const config = error.config;

    // Retry once if timeout or network error (for cold start Render).
    // IMPORTANT : uniquement pour les requêtes GET (idempotentes, sans effet
    // de bord). Relancer un POST comme /auth/register/ ou /auth/google/ peut
    // dupliquer une action déjà effectuée côté serveur : la 1ère tentative
    // crée bien le compte, mais si la réponse n'arrive pas à temps (cold
    // start), la 2e tentative automatique échoue ("déjà pris" / "déjà
    // existant") alors que tout s'est bien passé — l'utilisateur voit une
    // erreur pour un compte qui a pourtant été créé.
    const method = (config?.method || 'get').toLowerCase();
    if (method === 'get' && (error.code === 'ECONNABORTED' || !error.response) && !config._retry) {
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