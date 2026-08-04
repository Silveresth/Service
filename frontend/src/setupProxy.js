const { createProxyMiddleware } = require('http-proxy-middleware');
require('dotenv').config();

// Cible du proxy : lire depuis .env ou utiliser localhost en fallback.
// Cela évite les erreurs CORS : la requête part du serveur Node, pas du navigateur.
const API_TARGET = process.env.REACT_APP_API_URL || 'http://localhost:8000';

module.exports = function (app) {
  // Proxy HTTP pour l'API REST
  app.use(
    '/api',
    createProxyMiddleware({
      target: API_TARGET,
      changeOrigin: true,
      // Obligatoire pour le plan gratuit ngrok (évite la page d'avertissement)
      headers: { 'ngrok-skip-browser-warning': 'true' },
      on: {
        error: (err, req, res) => {
          console.error('[proxy /api] error:', err.message);
        },
      },
    })
  );

  // Proxy WebSocket pour le chat et les notifications
  app.use(
    '/ws',
    createProxyMiddleware({
      target: API_TARGET,
      changeOrigin: true,
      ws: true, // ← active le proxy WebSocket
      headers: { 'ngrok-skip-browser-warning': 'true' },
      on: {
        error: (err, req, res) => {
          console.error('[proxy /ws] error:', err.message);
        },
      },
    })
  );
};
