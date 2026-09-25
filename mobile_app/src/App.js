import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useAuth } from './context/AuthContext';
import { useNotification } from './context/NotificationContext';
import api from './api/axios';

// Pages
import HomeMobile from './pages/HomeMobile';
import LoginMobile from './pages/LoginMobile';
import RegisterMobile from './pages/RegisterMobile';
import ServicesMobile from './pages/ServicesMobile';
import ServiceDetailMobile from './pages/ServiceDetailMobile';
import SecteursMobile from './pages/SecteursMobile';
import BookingWizardMobile from './pages/BookingWizardMobile';
import SmartMatchMobile from './pages/SmartMatchMobile';
import MesReservationsMobile from './pages/MesReservationsMobile';
import PrestataireDashboardMobile from './pages/PrestataireDashboardMobile';
import MonAtelierMobile from './pages/MonAtelierMobile';
import MonAbonnementMobile from './pages/MonAbonnementMobile';
import PrestataireAjouterServiceMobile from './pages/PrestataireAjouterServiceMobile';
import PrestataireMesServicesMobile from './pages/PrestataireMesServicesMobile';
import ChatMobile from './pages/ChatMobile';
import MonCompteMobile from './pages/MonCompteMobile';
import EvaluerMobile from './pages/EvaluerMobile';
import NotificationsMobile from './pages/NotificationsMobile';
import MonAbonnementClientMobile from './pages/MonAbonnementClientMobile';
import AteliersMobile from './pages/AteliersMobile';

// Components
import Onboarding from './components/Onboarding';
import MobileChatbot from './components/MobileChatbot';
import InAppCallScreen from './components/InAppCallScreen';


// ─── Home Route (redirige selon le rôle) ────────────────────────────────────
function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        background: 'var(--mb-bg, #0b1329)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16
      }}>
        <div style={{
          width: 44,
          height: 44,
          borderRadius: '50%',
          border: '3.5px solid rgba(16, 185, 129, 0.1)',
          borderTopColor: '#10b981',
          animation: 'spin 1s linear infinite'
        }} />
        <span style={{ color: '#64748b', fontSize: '0.9rem', fontWeight: 600, fontFamily: 'Outfit, sans-serif' }}>
          Chargement de votre session...
        </span>
        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }
  if (!user && sessionStorage.getItem('sm_skipped_login') !== 'true') {
    return <Navigate to="/login" replace />;
  }
  if (user && user.type_compte === 'prestataire') return <Navigate to="/prestataire/dashboard" replace />;
  return <HomeMobile />;
}

// ─── Splash Screen ───────────────────────────────────────────────────────────
function SplashScreen({ onDone, loading }) {
  const [phase, setPhase] = useState('in'); // in | hold | out

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('hold'), 400);
    return () => clearTimeout(t1);
  }, []);

  useEffect(() => {
    if (loading) return; // Keep holding while auth details are being fetched
    const t2 = setTimeout(() => setPhase('out'), 600);
    const t3 = setTimeout(() => onDone(), 1150);
    return () => { clearTimeout(t2); clearTimeout(t3); };
  }, [loading, onDone]);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 99999,
      background: 'linear-gradient(145deg, #0b1329 0%, #0d1f38 50%, #061020 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      gap: 24,
      opacity: phase === 'out' ? 0 : 1,
      transition: phase === 'out' ? 'opacity 0.55s cubic-bezier(0.4,0,0.2,1)' : 'none',
      pointerEvents: phase === 'out' ? 'none' : 'all'
    }}>
      {/* Animated rings */}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        {[160, 220, 290].map((size, i) => (
          <div key={i} style={{
            position: 'absolute',
            width: size, height: size,
            borderRadius: '50%',
            border: `1.5px solid rgba(16,185,129,${0.12 - i * 0.04})`,
            animation: `splashPulse ${1.8 + i * 0.4}s ease-in-out ${i * 0.2}s infinite`
          }} />
        ))}
      </div>

      {/* Logo */}
      <div style={{
        width: 120, height: 120,
        borderRadius: 32,
        overflow: 'hidden',
        border: '2px solid rgba(16,185,129,0.4)',
        boxShadow: '0 0 0 8px rgba(16,185,129,0.08), 0 20px 60px rgba(0,0,0,0.5)',
        transform: phase === 'in' ? 'scale(0.7) translateY(20px)' : 'scale(1) translateY(0px)',
        opacity: phase === 'in' ? 0 : 1,
        transition: 'all 0.55s cubic-bezier(0.34,1.56,0.64,1)'
      }}>
        <img src="/SM.jpg" alt="Service Market" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </div>

      {/* Brand text */}
      <div style={{
        textAlign: 'center',
        transform: phase === 'in' ? 'translateY(16px)' : 'translateY(0)',
        opacity: phase === 'in' ? 0 : 1,
        transition: 'all 0.55s cubic-bezier(0.25,0.8,0.25,1) 0.15s'
      }}>
        <h1 style={{
          fontFamily: 'Outfit, sans-serif', fontWeight: 800, fontSize: '1.8rem',
          background: 'linear-gradient(135deg, #10b981 0%, #38bdf8 100%)',
          WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          margin: '0 0 6px', letterSpacing: '-0.5px'
        }}>
          Service Market
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.88rem', fontWeight: 600, margin: 0 }}>
          Togo · Artisans & Services à domicile
        </p>
      </div>

      {/* Loading dots / spinner */}
      <div style={{
        display: 'flex', gap: 6, marginTop: 8,
        opacity: phase === 'in' ? 0 : 1,
        transition: 'opacity 0.4s ease 0.3s'
      }}>
        {loading ? (
          <div className="mb-spinner" style={{
            width: 24,
            height: 24,
            border: '2.5px solid rgba(16, 185, 129, 0.1)',
            borderTop: '2.5px solid #10b981',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }} />
        ) : (
          [0, 1, 2].map(i => (
            <div key={i} style={{
              width: 6, height: 6, borderRadius: '50%', background: '#10b981',
              animation: `splashDot 1.2s ease-in-out ${i * 0.2}s infinite`
            }} />
          ))
        )}
      </div>

      <style>{`
        @keyframes splashPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.08); opacity: 0.5; }
        }
        @keyframes splashDot {
          0%, 100% { transform: translateY(0); opacity: 0.4; }
          50% { transform: translateY(-6px); opacity: 1; }
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

// ─── Offline Network Watcher Banner ──────────────────────────────────────────
function OfflineWatcher() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      console.log('[Network] Back online. Processing queued offline requests...');
      // Sync offline queue
      const queue = JSON.parse(localStorage.getItem('sm_offline_queue') || '[]');
      if (queue.length > 0) {
        localStorage.removeItem('sm_offline_queue');
        for (const req of queue) {
          try {
            await api({
              url: req.url,
              method: req.method,
              data: req.data,
              headers: req.headers
            });
            console.log('[Offline Sync] Sync succeeded for:', req.url);
          } catch (err) {
            console.error('[Offline Sync] Sync failed for:', req.url, err);
          }
        }
      }
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial check
    if (navigator.onLine) {
      handleOnline();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div style={{
      position: 'fixed', bottom: 74, left: 16, right: 16, zIndex: 9998,
      background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
      color: '#fff', padding: '10px 16px', borderRadius: 14, fontSize: '0.8rem',
      fontWeight: 700, boxShadow: '0 4px 18px rgba(239,68,68,0.25)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
      animation: 'mbSlideUp 0.35s ease'
    }}>
      <span>Mode hors-ligne</span>
    </div>
  );
}

// ─── App ─────────────────────────────────────────────────────────────────────
export default function App() {
  const { loading } = useAuth();
  const { showToast } = useNotification();
  const isNative = Capacitor.isNativePlatform();
  const skipSplash = 
    (!isNative && sessionStorage.getItem('sm_splash_shown') === 'true') || 
    (localStorage.getItem('sm_skip_splash') === 'true');
  const [showSplash, setShowSplash] = useState(!skipSplash);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    const handleWsMessage = (e) => {
      const data = e.detail;
      if (data && data.type === 'notification') {
        showToast(data.message, 'info');
      }
    };
    window.addEventListener('ws_message', handleWsMessage);
    return () => window.removeEventListener('ws_message', handleWsMessage);
  }, [showToast]);

  useEffect(() => {
    localStorage.removeItem('sm_skip_splash');
    const onboarded = localStorage.getItem('servicemarket_onboarded');
    if (!onboarded) setShowOnboarding(true);

    // Sécurité absolue : si le splash screen reste bloqué à cause d'une lenteur réseau
    // ou d'une erreur d'init, on force sa fermeture après 3 secondes.
    const fallbackTimer = setTimeout(() => {
      setShowSplash(false);
    }, 3500);

    return () => clearTimeout(fallbackTimer);
  }, []);

  const handleSplashDone = () => {
    if (!isNative) sessionStorage.setItem('sm_splash_shown', 'true');
    setShowSplash(false);
  };
  const handleFinishOnboarding = () => {
    localStorage.setItem('servicemarket_onboarded', 'true');
    setShowOnboarding(false);
    window.location.replace('/login');
  };

  if (showSplash) return <SplashScreen onDone={handleSplashDone} loading={loading} />;
  if (showOnboarding) return <Onboarding onFinish={handleFinishOnboarding} />;

  return (
    <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<HomeRoute />} />
          <Route path="/login" element={<LoginMobile />} />
          <Route path="/register" element={<RegisterMobile />} />

          {/* Services */}
          <Route path="/services" element={<ServicesMobile />} />
          <Route path="/services/:id" element={<ServiceDetailMobile />} />
          <Route path="/secteurs" element={<SecteursMobile />} />
          <Route path="/ateliers" element={<AteliersMobile />} />

          {/* Booking & AI */}
          <Route path="/booking-wizard" element={<BookingWizardMobile />} />
          <Route path="/smart-match" element={<SmartMatchMobile />} />

          {/* Client */}
          <Route path="/reservations" element={<MesReservationsMobile />} />
          <Route path="/activite" element={<MesReservationsMobile />} />
          <Route path="/evaluer" element={<EvaluerMobile />} />
          <Route path="/evaluer/:id" element={<EvaluerMobile />} />
          <Route path="/client/abonnement" element={<MonAbonnementClientMobile />} />

          {/* Prestataire */}
          <Route path="/prestataire/dashboard" element={<PrestataireDashboardMobile />} />
          <Route path="/prestataire/atelier" element={<MonAtelierMobile />} />
          <Route path="/prestataire/abonnement" element={<MonAbonnementMobile />} />
          <Route path="/prestataire/ajouter-service" element={<PrestataireAjouterServiceMobile />} />
          <Route path="/prestataire/ajouter-service/:id" element={<PrestataireAjouterServiceMobile />} />
          <Route path="/prestataire/mes-services" element={<PrestataireMesServicesMobile />} />

          {/* Shared */}
          <Route path="/chat" element={<ChatMobile />} />
          <Route path="/chat/:id" element={<ChatMobile />} />
          <Route path="/compte" element={<MonCompteMobile />} />
          <Route path="/profil" element={<MonCompteMobile />} />
          <Route path="/notifications" element={<NotificationsMobile />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <MobileChatbot />
        <InAppCallScreen />
        <OfflineWatcher />
      </BrowserRouter>
  );
}
