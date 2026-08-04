import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider, AuthGuard } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';
import './index.css';
import App from './App';
import 'bootstrap-icons/font/bootstrap-icons.css';


// ── Enregistrement Service Worker PWA ──
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('[PWA] Service Worker actif :', reg.scope))
      .catch(err => console.warn('[PWA] Échec SW :', err));
  });
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          {/* AuthGuard bloque le rendu jusqu'à ce que l'auth soit résolue (évite le flash Home/Login) */}
          <AuthGuard>
            <App />
          </AuthGuard>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
);
