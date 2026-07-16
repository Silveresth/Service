import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import './index.css';
import './i18n';
import './utils/syncManager';
import App from './App';
import 'bootstrap-icons/font/bootstrap-icons.css';

// L'enregistrement du Service Worker PWA est géré par le hook usePWA()
// (via <OfflineBanner /> monté globalement dans App.js) : un seul point
// d'enregistrement, avec suivi d'état réel (swReady / isOffline).

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  </React.StrictMode>
);